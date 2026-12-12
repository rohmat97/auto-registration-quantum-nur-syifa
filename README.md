# QNS Auto Registration

Automates the **Pendaftaran Terapi Quantum Nur Syifa (QNS)** registration. You can run it on your machine or trigger it from GitHub Actions.

**Flow:** https://linktr.ee/QNS_Adiyusman → click **PENDAFTARAN TERAPI QUANTUM NUR SYIFA (QNS)** → open the Apps Script form → fill the form right away (even while it says `PENDAFTARAN BELUM DIBUKA`) and keep it filled → wait until the status is `PENDAFTARAN DIBUKA` → click **KIRIM PENDAFTARAN** → save screenshot + download PDF receipt → optionally email them.

## Project structure
```
src/run.js                       Entry point (auto-setup + run)
src/register.js                  Playwright runner (local + CI)
src/mailer.js                    SMTP email sender (attaches PDF + screenshot)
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
Before the first run, copy `.env.example` to `.env` and fill in the patient data (`NAMA_PASIEN` and `ALAMAT` are required). `.env` is git-ignored, so personal data never gets committed.

**Form fields it fills:**
| Field | Value |
|---|---|
| Nama Pasien | `NAMA_PASIEN` |
| Jenis Kelamin | `JENIS_KELAMIN` (default `Laki-laki`) |
| Tanggal Terapi | First available date (skips "Pilih tanggal terapi") |
| Alamat Lengkap | `ALAMAT` |
| Pilihan Keluhan | `KELUHAN` (default `Lainnya`) |

To start the real run before 06.00 WIB, run `npm start` at 05:55. It checks the status every 1.5 s for up to `MAX_WAIT_MINUTES` (default 30). It exits with `0` on success and `1` on failure. Screenshots and the result go to `output/`.

## Run from the pipeline (GitHub Actions)
The workflow is [`.github/workflows/register.yml`](.github/workflows/register.yml).

- **Manual only (no automatic schedule):**
  - **Phone / Browser (GitHub app or mobile browser):** open the repo → **Actions** → **QNS Auto Registration** → **Run workflow**. Uncheck `dry_run` for a real registration (`dry_run` is **on by default**).
  - **One-tap from phone (iPhone Shortcuts / Android HTTP Request):** send a `POST` to `https://api.github.com/repos/<owner>/<repo>/actions/workflows/register.yml/dispatches` with header `Authorization: Bearer <GitHub_PAT>` (fine-grained token with `Actions: Read and write`) and JSON body `{"ref":"main","inputs":{"dry_run":"false","max_wait_minutes":"45"}}`.
  - **CLI:** `gh workflow run register.yml -f dry_run=false`
- Screenshots, the PDF receipt, and the result JSON are uploaded as a run artifact (`qns-result-<run_id>`).

### Repository settings
Go to **Settings → Secrets and variables → Actions**. Store personal data as **Secrets** (they are masked in logs).

| Type | Name | Required | Example |
|---|---|---|---|
| Secret | `NAMA_PASIEN` | yes | patient's full name |
| Secret | `ALAMAT` | yes | full address |
| Secret | `EMAIL_TO` | no | recipient email for PDF & screenshot |
| Secret | `SMTP_USER` | no | sender email (e.g. Gmail address) |
| Secret | `SMTP_PASS` | no | SMTP / Gmail App Password |
| Variable | `JENIS_KELAMIN` | no | `Laki-laki` |
| Variable | `KELUHAN` | no | `Lainnya` (comma-separated) |
| Variable | `KETERANGAN` | no | *(empty)* |

> [!WARNING]
> The uploaded run artifact holds screenshots of the filled form, so it shows the name and address. In a public repo, anyone signed in to GitHub can download it. Keep the repo private, or remove the upload step.

## Environment variables
| Var | Default | Meaning |
|---|---|---|
| `DRY_RUN` | `false` | Fill the form without submitting |
| `HEADLESS` | `true` | `false` shows the browser window |
| `POLL_INTERVAL_MS` | `1500` | How often to check the status |
| `MAX_WAIT_MINUTES` | `30` | How long to wait for registration to open |
| `MAX_SUBMIT_ATTEMPTS` | `3` | How many times to retry if the server rejects the submission |
| `FORM_URL` | Apps Script URL | Used if the Linktree step fails |
| `EMAIL_TO` | *(empty)* | Recipient email for the PDF receipt & screenshot on success |
| `SMTP_HOST` | `smtp.gmail.com` | SMTP server host |
| `SMTP_PORT` | `465` | SMTP server port |
| `SMTP_SECURE` | `true` | Use TLS (`true` for port 465, `false` for 587) |
| `SMTP_USER` | *(empty)* | SMTP username / sender email |
| `SMTP_PASS` | *(empty)* | SMTP password (for Gmail, use a 16-character App Password) |

