// Single entry point: auto-installs dependencies + Chromium if missing, then runs the registration.
// Usage:  npm start                 real run
//         npm start -- --dry-run    fill only, no submit
//         npm start -- --headed     show browser window
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sh = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });

// 1. Dependencies
if (!fs.existsSync(path.join(root, 'node_modules', 'playwright'))) {
  console.log('> Installing dependencies...');
  sh('npm install --no-audit --no-fund');
}

// 2. Chromium
const { chromium } = await import('playwright');
if (!fs.existsSync(chromium.executablePath())) {
  console.log('> Installing Chromium...');
  sh(`npx playwright install ${process.env.CI ? '--with-deps ' : ''}chromium`);
}

// 3. Run (fresh process so newly installed packages/env load cleanly)
const args = ['--env-file-if-exists=.env', 'src/register.js', ...process.argv.slice(2)];
const r = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
process.exit(r.status ?? 1);
