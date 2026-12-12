// ==UserScript==
// @name         QNS Auto Registration
// @namespace    https://github.com/rohmat97/auto-registration-quantum-nur-syifa
// @version      2.1.0
// @description  Linktree -> QNS form. Polls until registration opens, fills the form, clicks KIRIM PENDAFTARAN.
// @author       rohmat97
// @match        https://linktr.ee/QNS_Adiyusman*
// @match        https://*-script.googleusercontent.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const CONFIG = {
    // Fill these in your local Tampermonkey copy only. Do NOT commit real data.
    namaPasien: 'NAMA LENGKAP PASIEN',
    jenisKelamin: 'Laki-laki', // exact option text: "Laki-laki" | "Perempuan"
    alamatLengkap: 'ALAMAT LENGKAP PASIEN',
    pilihanKeluhan: ['Lainnya'], // values: "Ginjal", "Kanker atau Benjolan", "Fungsi Syaraf", "Lainnya"
    keteranganKeluhan: '',
    linktreeButtonText: 'PENDAFTARAN TERAPI',
    pollIntervalMs: 1500, // how often to re-check status (calls the page's own refreshPublic())
    maxSubmitAttempts: 3, // retries if server rejects (e.g. race on quota)
    autoSubmit: true,
  };

  // ---------------------------------------------------------------------------
  // Step 1: Linktree -> click "PENDAFTARAN TERAPI QUANTUM NUR SYIFA (QNS)"
  // ---------------------------------------------------------------------------
  if (location.hostname === 'linktr.ee') {
    const tryClick = () => {
      const link = Array.from(document.querySelectorAll('a[href]')).find((a) =>
        (a.textContent || '').toUpperCase().includes(CONFIG.linktreeButtonText)
      );
      if (!link) return false;
      location.href = link.href; // same tab (button normally opens new tab)
      return true;
    };
    if (!tryClick()) {
      const t = setInterval(() => tryClick() && clearInterval(t), 300);
      setTimeout(() => clearInterval(t), 15000);
    }
    return;
  }

  // ---------------------------------------------------------------------------
  // Step 2: QNS form (Apps Script sandbox iframe on *-script.googleusercontent.com)
  // The form may live in this document or a nested same-origin iframe.
  // ---------------------------------------------------------------------------
  function findFormDoc(doc, depth = 0) {
    if (!doc || depth > 4) return null;
    if (doc.getElementById('regForm') && doc.getElementById('tanggalTerapi')) return doc;
    for (const f of doc.querySelectorAll('iframe')) {
      try {
        const found = findFormDoc(f.contentDocument, depth + 1);
        if (found) return found;
      } catch (_) {
        /* cross-origin frame, skip */
      }
    }
    return null;
  }

  // Run JS inside the form's page context (works regardless of Tampermonkey inject world).
  function runInPage(doc, code) {
    const s = doc.createElement('script');
    s.textContent = code;
    (doc.head || doc.documentElement).appendChild(s);
    s.remove();
  }

  function setStatus(doc, msg, color = '#1e293b') {
    let b = doc.getElementById('qns-auto-status');
    if (!b) {
      b = doc.createElement('div');
      b.id = 'qns-auto-status';
      Object.assign(b.style, {
        position: 'fixed', bottom: '12px', right: '12px', zIndex: '999999',
        padding: '10px 14px', borderRadius: '8px', color: '#fff',
        font: '600 13px system-ui, sans-serif', maxWidth: '340px',
        boxShadow: '0 4px 12px rgba(0,0,0,.25)',
      });
      doc.body.appendChild(b);
    }
    b.style.background = color;
    b.textContent = 'QNS Auto: ' + msg;
  }

  function setValue(el, value) {
    if (!el || el.value === value) return;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function fillForm(doc) {
    const form = doc.getElementById('regForm');
    setValue(form.querySelector('input[name="nama"]'), CONFIG.namaPasien);

    const gender = form.querySelector('select[name="gender"]');
    const gOpt = Array.from(gender.options).find(
      (o) => o.textContent.trim().toLowerCase() === CONFIG.jenisKelamin.toLowerCase()
    );
    if (gOpt) setValue(gender, gOpt.value);

    const tgl = doc.getElementById('tanggalTerapi');
    const avail = Array.from(tgl.options).filter((o) => o.value !== '' && !o.disabled);
    const pick = avail.find((o) => o.value === tgl.value) || avail[0];
    if (pick) setValue(tgl, pick.value);

    setValue(form.querySelector('textarea[name="alamat"]'), CONFIG.alamatLengkap);

    form.querySelectorAll('input[name="keluhan"]').forEach((cb) => {
      const want = CONFIG.pilihanKeluhan.includes(cb.value);
      if (cb.checked !== want) cb.click();
    });

    if (CONFIG.keteranganKeluhan) {
      setValue(form.querySelector('textarea[name="keterangan"]'), CONFIG.keteranganKeluhan);
    }
    return pick ? pick.textContent.trim() : '';
  }

  function isOpen(doc) {
    const status = (doc.getElementById('statusBox')?.textContent || '').toUpperCase();
    const btn = doc.getElementById('submitBtn');
    const dates = Array.from(doc.getElementById('tanggalTerapi').options).filter((o) => o.value !== '');
    return status.startsWith('PENDAFTARAN DIBUKA') && btn && !btn.disabled && dates.length > 0;
  }

  function isSuccess(doc) {
    const box = doc.getElementById('resultBox');
    return box && !box.classList.contains('hidden');
  }

  function start(doc) {
    // Claim the document so only one injected instance (outer/inner frame) acts.
    if (doc.documentElement.dataset.qnsAuto) return;
    doc.documentElement.dataset.qnsAuto = 'running';

    // Replace blocking alert() with a non-blocking one that records the message.
    runInPage(doc, `window.alert=function(m){document.documentElement.dataset.qnsAlert=String(m&&m.message||m);console.warn('[QNS alert]',m)};`);

    let attempts = 0;
    let submitting = false;

    const tick = () => {
      if (isSuccess(doc)) {
        const no = doc.getElementById('regNo')?.textContent || '';
        setStatus(doc, `BERHASIL ✅ ${no} (mengunduh PDF...)`, '#15803d');
        doc.documentElement.dataset.qnsAuto = 'done';
        doc.getElementById('pdfBtn')?.click();
        return; // stop
      }

      if (submitting) {
        const btn = doc.getElementById('submitBtn');
        const alertMsg = doc.documentElement.dataset.qnsAlert;
        if (alertMsg && btn && !btn.disabled) {
          // Server rejected; button re-enabled by page.
          delete doc.documentElement.dataset.qnsAlert;
          submitting = false;
          if (attempts >= CONFIG.maxSubmitAttempts) {
            setStatus(doc, `Gagal: ${alertMsg}`, '#b91c1c');
            return; // stop
          }
          setStatus(doc, `Ditolak (${alertMsg}). Retry...`, '#b45309');
        }
        return setTimeout(tick, 500);
      }

      if (!isOpen(doc)) {
        fillForm(doc); // pre-fill / keep filled even while PENDAFTARAN BELUM DIBUKA
        const status = doc.getElementById('statusBox')?.textContent?.trim() || '...';
        setStatus(doc, `${status} — cek ulang tiap ${CONFIG.pollIntervalMs / 1000}s`, '#b45309');
        runInPage(doc, 'try{refreshPublic()}catch(e){}');
        return setTimeout(tick, CONFIG.pollIntervalMs);
      }

      const picked = fillForm(doc);
      if (!CONFIG.autoSubmit) {
        setStatus(doc, `Form terisi (${picked}). Klik KIRIM manual.`, '#2563eb');
        return;
      }
      attempts += 1;
      submitting = true;
      setStatus(doc, `Mengirim (${picked}) percobaan ${attempts}...`, '#2563eb');
      doc.getElementById('submitBtn').click();
      setTimeout(tick, 500);
    };

    tick();
  }

  // Wait for the form (outer sandbox frame loads the inner user frame asynchronously).
  const startedAt = Date.now();
  const waiter = setInterval(() => {
    const doc = findFormDoc(document);
    if (doc) {
      clearInterval(waiter);
      start(doc);
    } else if (Date.now() - startedAt > 30000) {
      clearInterval(waiter);
    }
  }, 300);
})();
