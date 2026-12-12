const env = process.env;
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);

const bool = (v, def) => (v === undefined || v === '' ? def : /^(1|true|yes|on)$/i.test(v));
const int = (v, def) => (v === undefined || v === '' || isNaN(Number(v)) ? def : Number(v));
const str = (v, def) => (v === undefined || v === '' ? def : v);

export const config = {
  // Patient data (personal: set via .env locally or Secrets in CI, never hardcode here)
  namaPasien: str(env.NAMA_PASIEN, ''),
  jenisKelamin: str(env.JENIS_KELAMIN, 'Laki-laki'), // "Laki-laki" | "Perempuan"
  alamatLengkap: str(env.ALAMAT, ''),
  // Comma separated: Ginjal, Kanker atau Benjolan, Fungsi Syaraf, Lainnya
  pilihanKeluhan: str(env.KELUHAN, 'Lainnya').split(',').map((s) => s.trim()).filter(Boolean),
  keterangan: str(env.KETERANGAN, ''),

  // Navigation
  linktreeUrl: str(env.LINKTREE_URL, 'https://linktr.ee/QNS_Adiyusman'),
  linktreeButtonText: str(env.LINKTREE_BUTTON_TEXT, 'PENDAFTARAN TERAPI'),
  // Fallback if Linktree fails / button not found
  formUrl: str(
    env.FORM_URL,
    'https://script.google.com/macros/s/AKfycbw2Pw9U2QysKkFH43dHz8P7CB3WrHCT1jZv6pRxgJGCrWqaz1h2-oVGfF2RF8zhnCuN/exec'
  ),

  // Behaviour
  dryRun: flag('dry-run') || bool(env.DRY_RUN, false), // fill form but do not click KIRIM
  headless: flag('headed') ? false : bool(env.HEADLESS, true),
  pollIntervalMs: int(env.POLL_INTERVAL_MS, 1500),
  maxWaitMinutes: int(env.MAX_WAIT_MINUTES, 30), // how long to wait for registration to open
  maxSubmitAttempts: int(env.MAX_SUBMIT_ATTEMPTS, 3),
  outputDir: str(env.OUTPUT_DIR, 'output'),

  // Email notification on success (optional)
  emailTo: str(env.EMAIL_TO, ''),
  smtpHost: str(env.SMTP_HOST, 'smtp.gmail.com'),
  smtpPort: int(env.SMTP_PORT, 465),
  smtpSecure: bool(env.SMTP_SECURE, true),
  smtpUser: str(env.SMTP_USER, ''),
  smtpPass: str(env.SMTP_PASS, ''),
};

const missing = [
  ['NAMA_PASIEN', config.namaPasien],
  ['ALAMAT', config.alamatLengkap],
].filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.error(`Missing required env: ${missing.join(', ')}. Copy .env.example to .env and fill it in (or set repo Secrets in CI).`);
  process.exit(1);
}
