// ==UserScript==
// @name         QNS Auto Registration
// @namespace    https://github.com/rohmat97/auto-registration-quantum-nur-syifa
// @version      1.0.0
// @description  Auto-refresh while registration is closed, fill QNS therapy registration form, and click Kirim Pendaftaran.
// @author       rohmat97
// @match        https://REPLACE_WITH_YOUR_REGISTRATION_URL/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const CONFIG = {
    namaPasien: 'Rohmat Dasuki',
    jenisKelamin: 'Laki-laki',
    alamatLengkap: 'kp.cinunuk hilir rt 002 rw 004 ds.cinunuk kec.wanaraja kab. garut',
    pilihanKeluhan: ['Lainnya'],
    keteranganKeluhan: '',
    refreshIntervalMs: 1500,
    domWaitTimeoutMs: 8000,
    pollIntervalMs: 250,
    autoSubmit: true,
    preventDuplicateSubmit: true,
  };

  const SUBMIT_GUARD_KEY = 'qns_auto_register_submitted_v1';

  // --- UI Status Badge ---
  function setStatus(message, color = '#1e293b') {
    let badge = document.getElementById('qns-auto-register-status');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'qns-auto-register-status';
      Object.assign(badge.style, {
        position: 'fixed',
        bottom: '16px',
        right: '16px',
        zIndex: '999999',
        padding: '10px 14px',
        borderRadius: '8px',
        color: '#ffffff',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontWeight: '600',
        boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
        maxWidth: '320px',
      });
      document.body.appendChild(badge);
    }
    badge.style.backgroundColor = color;
    badge.textContent = `QNS Auto: ${message}`;
  }

  // --- Framework-safe DOM Setters ---
  function setNativeValue(el, value) {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;

    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }

    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function setCheckbox(checkbox, checked) {
    if (!checkbox || checkbox.checked === checked) return;
    checkbox.click();
    if (checkbox.checked !== checked) {
      checkbox.checked = checked;
      checkbox.dispatchEvent(new Event('input', { bubbles: true }));
      checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  // --- Element Finders ---
  function isRegistrationClosed() {
    const bodyText = (document.body?.innerText || '').toUpperCase();
    return bodyText.includes('PENDAFTARAN BELUM DIBUKA');
  }

  function findInputByPlaceholder(regex) {
    return Array.from(document.querySelectorAll('input, textarea')).find((el) =>
      regex.test(el.getAttribute('placeholder') || '')
    );
  }

  function findSelectByOptionText(regex) {
    return Array.from(document.querySelectorAll('select')).find((sel) =>
      Array.from(sel.options).some((opt) => regex.test(opt.textContent || ''))
    );
  }

  function getAvailableTherapyDates(selectEl) {
    if (!selectEl) return [];
    return Array.from(selectEl.options).filter((opt) => {
      const text = (opt.textContent || '').trim();
      const val = (opt.value || '').trim();
      return val !== '' && !opt.disabled && !/^pilih tanggal terapi$/i.test(text);
    });
  }

  function findCheckboxByLabelText(targetText) {
    const normalizedTarget = targetText.trim().toLowerCase();
    const checkboxes = Array.from(document.querySelectorAll('input[type="checkbox"]'));

    for (const cb of checkboxes) {
      // Check wrapping or associated <label>
      const label = cb.closest('label') || (cb.id ? document.querySelector(`label[for="${cb.id}"]`) : null);
      const containerText = (label?.textContent || cb.parentElement?.textContent || '').trim().toLowerCase();
      if (containerText === normalizedTarget || containerText.includes(normalizedTarget)) {
        return cb;
      }
    }
    return null;
  }

  function findSubmitButton() {
    return Array.from(document.querySelectorAll('button, input[type="submit"]')).find((el) => {
      const text = (el.textContent || el.value || '').trim();
      return /kirim pendaftaran/i.test(text);
    });
  }

  // --- Main Execution ---
  async function waitForFormReady() {
    const start = Date.now();
    while (Date.now() - start < CONFIG.domWaitTimeoutMs) {
      const namaInput = findInputByPlaceholder(/nama lengkap pasien/i);
      const tanggalSelect = findSelectByOptionText(/pilih tanggal terapi/i);
      if (namaInput && tanggalSelect) {
        return { namaInput, tanggalSelect };
      }
      await new Promise((r) => setTimeout(r, CONFIG.pollIntervalMs));
    }
    return null;
  }

  function scheduleReload(reason) {
    setStatus(`${reason} Reloading in ${CONFIG.refreshIntervalMs / 1000}s...`, '#b45309');
    setTimeout(() => {
      window.location.reload();
    }, CONFIG.refreshIntervalMs);
  }

  async function run() {
    if (CONFIG.preventDuplicateSubmit && sessionStorage.getItem(SUBMIT_GUARD_KEY) === 'true') {
      setStatus('Already submitted in this tab. Clear sessionStorage to re-run.', '#0f766e');
      return;
    }

    setStatus('Waiting for form to load...');
    const ready = await waitForFormReady();

    if (!ready) {
      scheduleReload('Form not found yet.');
      return;
    }

    if (isRegistrationClosed()) {
      scheduleReload('Pendaftaran belum dibuka.');
      return;
    }

    const { namaInput, tanggalSelect } = ready;
    const availableDates = getAvailableTherapyDates(tanggalSelect);
    if (availableDates.length === 0) {
      scheduleReload('No therapy dates available yet.');
      return;
    }

    setStatus('Filling form fields...', '#2563eb');

    // 1. Nama Pasien
    setNativeValue(namaInput, CONFIG.namaPasien);

    // 2. Jenis Kelamin
    const genderSelect = findSelectByOptionText(/pilih jenis kelamin/i);
    if (genderSelect) {
      const genderOption = Array.from(genderSelect.options).find((opt) =>
        /laki[\s-]*laki/i.test(opt.textContent || opt.value || '')
      );
      if (genderOption) {
        setNativeValue(genderSelect, genderOption.value);
      }
    }

    // 3. Tanggal Terapi (first available option)
    setNativeValue(tanggalSelect, availableDates[0].value);

    // 4. Alamat Lengkap
    const alamatInput = findInputByPlaceholder(/alamat lengkap pasien/i);
    if (alamatInput) {
      setNativeValue(alamatInput, CONFIG.alamatLengkap);
    }

    // 5. Pilihan Keluhan
    for (const keluhan of CONFIG.pilihanKeluhan) {
      const cb = findCheckboxByLabelText(keluhan);
      if (cb) {
        setCheckbox(cb, true);
      }
    }

    // 6. Keterangan keluhan / lainnya (optional)
    if (CONFIG.keteranganKeluhan) {
      const ketInput = findInputByPlaceholder(/tuliskan keterangan tambahan/i);
      if (ketInput) {
        setNativeValue(ketInput, CONFIG.keteranganKeluhan);
      }
    }

    // 7. Submit
    if (CONFIG.autoSubmit) {
      const submitBtn = findSubmitButton();
      if (submitBtn && !submitBtn.disabled) {
        if (CONFIG.preventDuplicateSubmit) {
          sessionStorage.setItem(SUBMIT_GUARD_KEY, 'true');
        }
        setStatus('Submitting registration...', '#15803d');
        submitBtn.click();
      } else {
        setStatus('Form filled, but "Kirim Pendaftaran" button is disabled or missing.', '#b91c1c');
      }
    } else {
      setStatus('Form filled. Ready for manual submit.', '#15803d');
    }
  }

  run();
})();
