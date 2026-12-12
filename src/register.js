import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[${new Date().toISOString()}]`, ...a);

const OPEN_PREFIX = 'PENDAFTARAN DIBUKA';

/** Open Linktree, click the QNS registration button, return the page holding the form. */
async function openForm(context) {
  const page = await context.newPage();
  try {
    log(`Opening Linktree: ${config.linktreeUrl}`);
    await page.goto(config.linktreeUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    const btn = page.locator('a[href]', { hasText: new RegExp(config.linktreeButtonText, 'i') }).first();
    await btn.waitFor({ state: 'visible', timeout: 20_000 });
    const href = await btn.getAttribute('href');
    log(`Found button -> ${href}`);

    // Button opens a new tab; handle both new-tab and same-tab behaviour.
    const [popup] = await Promise.all([
      context.waitForEvent('page', { timeout: 10_000 }).catch(() => null),
      btn.click(),
    ]);
    if (popup) {
      await page.close();
      return popup;
    }
    return page;
  } catch (err) {
    log(`Linktree step failed (${err.message}). Falling back to direct form URL.`);
    await page.goto(config.formUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    return page;
  }
}

/** The form lives in a nested Apps Script sandbox iframe; find the frame that contains #regForm. */
async function findFormFrame(page, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    for (const frame of page.frames()) {
      try {
        if (await frame.locator('#regForm #tanggalTerapi').count()) return frame;
      } catch {
        /* frame detached, ignore */
      }
    }
    await sleep(500);
  }
  throw new Error('Form #regForm not found within timeout');
}

async function readState(frame) {
  return frame.evaluate(() => {
    const status = (document.getElementById('statusBox')?.textContent || '').trim();
    const btn = document.getElementById('submitBtn');
    const dates = [...document.getElementById('tanggalTerapi').options]
      .filter((o) => o.value !== '' && !o.disabled)
      .map((o) => ({ value: o.value, text: o.textContent.trim() }));
    const resultBox = document.getElementById('resultBox');
    return {
      status,
      submitDisabled: !btn || btn.disabled,
      submitText: btn?.textContent?.trim() || '',
      dates,
      success: !!resultBox && !resultBox.classList.contains('hidden'),
      regNo: document.getElementById('regNo')?.textContent?.trim() || '',
      resultText: document.getElementById('resultText')?.textContent?.trim() || '',
    };
  });
}

async function refreshStatus(frame) {
  // Page's own function: re-fetches status + schedules via google.script.run
  await frame.evaluate(() => typeof refreshPublic === 'function' && refreshPublic()).catch(() => {});
}

async function fillForm(frame, dateValue) {
  const form = frame.locator('#regForm');
  await form.locator('input[name="nama"]').fill(config.namaPasien);
  await form.locator('select[name="gender"]').selectOption({ label: config.jenisKelamin });
  await form.locator('#tanggalTerapi').selectOption(dateValue);
  await form.locator('textarea[name="alamat"]').fill(config.alamatLengkap);
  for (const cb of await form.locator('input[name="keluhan"]').all()) {
    const want = config.pilihanKeluhan.includes(await cb.getAttribute('value'));
    await cb.setChecked(want);
  }
  if (config.keterangan) await form.locator('textarea[name="keterangan"]').fill(config.keterangan);
}

async function saveArtifacts(page, name, data) {
  await fs.mkdir(config.outputDir, { recursive: true });
  const shot = path.join(config.outputDir, `${name}.png`);
  await page.screenshot({ path: shot, fullPage: true }).catch(() => {});
  await fs.writeFile(path.join(config.outputDir, `${name}.json`), JSON.stringify(data, null, 2));
  log(`Saved ${shot}`);
}

async function main() {
  log('Config:', { ...config, alamatLengkap: '***' });
  const browser = await chromium.launch({ headless: config.headless });
  const context = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  let page;
  let lastAlert = null;

  try {
    page = await openForm(context);
    page.on('dialog', async (d) => {
      lastAlert = d.message();
      log(`Dialog: ${lastAlert}`);
      await d.accept().catch(() => {});
    });

    const frame = await findFormFrame(page);
    log('Form frame found.');

    // Wait for registration to open
    const deadline = Date.now() + config.maxWaitMinutes * 60_000;
    let state = await readState(frame);
    let lastStatus = '';
    let lastHeartbeat = Date.now();
    let checks = 0;
    log(`Waiting for registration to open (checking every ${config.pollIntervalMs / 1000}s, max ${config.maxWaitMinutes} min)...`);
    while (true) {
      checks++;
      state = await readState(frame);
      const open = state.status.toUpperCase().startsWith(OPEN_PREFIX) && !state.submitDisabled && state.dates.length;
      if (open) break;
      if (state.status !== lastStatus) {
        log(`Status: "${state.status}" | dates: ${state.dates.length}`);
        lastStatus = state.status;
        lastHeartbeat = Date.now();
      } else if (Date.now() - lastHeartbeat >= 30_000) {
        const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
        log(`Still waiting... "${state.status}" | checks: ${checks} | gives up in ${Math.floor(left / 60)}m${left % 60}s`);
        lastHeartbeat = Date.now();
      }
      if (Date.now() > deadline) {
        await saveArtifacts(page, 'timeout', state);
        if (config.dryRun) {
          log('DRY RUN: registration not open; form reachable. Exiting OK.');
          return 0;
        }
        throw new Error(`Registration did not open within ${config.maxWaitMinutes} min. Last status: ${state.status}`);
      }
      await refreshStatus(frame);
      await sleep(config.pollIntervalMs);
    }

    log(`OPEN! Dates: ${state.dates.map((d) => d.text).join(' | ')}`);

    for (let attempt = 1; attempt <= config.maxSubmitAttempts; attempt++) {
      state = await readState(frame);
      if (!state.dates.length) throw new Error('No dates available (quota full).');
      const date = state.dates[0];
      await fillForm(frame, date.value);
      log(`Filled form, date: ${date.text}`);

      if (config.dryRun) {
        await saveArtifacts(page, 'dry-run-filled', { date, state });
        log('DRY RUN: not submitting.');
        return 0;
      }

      lastAlert = null;
      log(`Submitting (attempt ${attempt})...`);
      await frame.locator('#submitBtn').click();

      // Wait for success, or failure (alert + button re-enabled)
      const end = Date.now() + 60_000;
      while (Date.now() < end) {
        state = await readState(frame);
        if (state.success) {
          log(`SUCCESS ✅ ${state.regNo} | ${state.resultText}`);
          await saveArtifacts(page, 'success', state);
          return 0;
        }
        if (lastAlert && !state.submitDisabled) break;
        await sleep(400);
      }
      log(`Attempt ${attempt} failed: ${lastAlert || 'no response within 60s'}`);
      await refreshStatus(frame);
      await sleep(1000);
    }
    throw new Error(`Submission failed after ${config.maxSubmitAttempts} attempts. Last: ${lastAlert}`);
  } catch (err) {
    log(`ERROR: ${err.message}`);
    if (page) await saveArtifacts(page, 'error', { error: err.message, lastAlert });
    return 1;
  } finally {
    await browser.close();
  }
}

process.exit(await main());
