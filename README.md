# QNS Auto Registration

Automates the **Pendaftaran Terapi Quantum Nur Syifa (QNS)** registration. You can run it on your machine or trigger it from GitHub Actions.

**Flow:** https://linktr.ee/QNS_Adiyusman → click **PENDAFTARAN TERAPI QUANTUM NUR SYIFA (QNS)** → open the Apps Script form → wait until the status is `PENDAFTARAN DIBUKA` → fill the form → click **KIRIM PENDAFTARAN** → save a screenshot showing the register number.

## Project structure
```
src/run.js                       Entry point (auto-setup + run)
src/register.js                  Playwright runner (local + CI)
src/config.js                    Config from env vars, with defaults
.env.example                     Template for local config
.github/workflows/register.yml   GitHub Actions pipeline
userscript/                      Optional Tampermonkey version (runs in your own browser)
output/                          Screenshots + result JSON (git-ignored)
```

## Run locally
Requires Node.js 20.6 or newer.

One command. It installs the dependencies and Chromium automatically the first time, then runs:
```bash
npm start
```
Optional flags:
```bash
npm start -- --dry-run   # fill the form, do NOT submit (safe test)
npm start -- --headed    # show the browser window
```
To change the patient data or behaviour, copy `.env.example` to `.env` and edit it (optional).

To start the real run before 06.00 WIB, run `npm start` around 05:45. It checks the status every 1.5 s for up to `MAX_WAIT_MINUTES` (default 30). It exits with `0` on success and `1` on failure. Screenshots and the result go to `output/`.

## Run from the pipeline (GitHub Actions)
The workflow is [`.github/workflows/register.yml`](.github/workflows/register.yml).

- **Scheduled:** runs at **05:40 WIB on Sunday–Wednesday** (`cron: 40 22 * * 6,0,1,2` in UTC), then waits for the 06.00 opening.
- **Manual:** go to the **Actions** tab, pick **QNS Auto Registration**, and click **Run workflow**. `dry_run` is **on by default** for manual runs.
- **CLI:** `gh workflow run register.yml -f dry_run=false`
- Screenshots and the result JSON are uploaded as a run artifact (`qns-result-<run_id>`).

### Optional repository settings
Go to **Settings → Secrets and variables → Actions**. Anything you leave unset uses the defaults in `src/config.js`.

| Type | Name | Example |
|---|---|---|
| Variable | `NAMA_PASIEN` | `Rohmat Dasuki` |
| Variable | `JENIS_KELAMIN` | `Laki-laki` |
| Variable | `KELUHAN` | `Lainnya` (comma-separated) |
| Variable | `KETERANGAN` | *(empty)* |
| Secret | `ALAMAT` | full address |

## Environment variables
| Var | Default | Meaning |
|---|---|---|
| `DRY_RUN` | `false` | Fill the form without submitting |
| `HEADLESS` | `true` | `false` shows the browser window |
| `POLL_INTERVAL_MS` | `1500` | How often to check the status |
| `MAX_WAIT_MINUTES` | `30` | How long to wait for registration to open |
| `MAX_SUBMIT_ATTEMPTS` | `3` | How many times to retry if the server rejects the submission |
| `FORM_URL` | Apps Script URL | Used if the Linktree step fails |

> ⚠️ GitHub scheduled runs can start several minutes late when GitHub is busy. Starting at 05:40 leaves some buffer. For the best timing, run it locally as well.
