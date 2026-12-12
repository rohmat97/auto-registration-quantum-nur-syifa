import fs from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { config } from './config.js';

/**
 * Send registration proof (downloaded PDF and/or screenshot) via SMTP when configured.
 * Never throws on missing config so a successful registration still exits 0.
 */
export async function sendSuccessEmail({ regNo, resultText, pdfPath, screenshotPath }) {
  if (!config.emailTo) {
    console.log('Email skipped: EMAIL_TO is not set.');
    return false;
  }
  if (!config.smtpUser || !config.smtpPass) {
    console.log('Email skipped: SMTP_USER or SMTP_PASS is not set.');
    return false;
  }

  const attachments = [];
  for (const filePath of [pdfPath, screenshotPath]) {
    if (!filePath) continue;
    try {
      await fs.access(filePath);
      attachments.push({ filename: path.basename(filePath), path: filePath });
    } catch {
      /* file does not exist, skip */
    }
  }

  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass,
    },
  });

  await transporter.sendMail({
    from: config.smtpUser,
    to: config.emailTo,
    subject: `QNS Pendaftaran Berhasil${regNo ? `: ${regNo}` : ''}`,
    text: [
      'Pendaftaran Terapi Quantum Nur Syifa (QNS) berhasil.',
      regNo ? `Nomor Pendaftaran: ${regNo}` : '',
      resultText || '',
      '',
      attachments.length
        ? `Lampiran: ${attachments.map((a) => a.filename).join(', ')}`
        : 'Tidak ada lampiran.',
    ]
      .filter(Boolean)
      .join('\n'),
    attachments,
  });

  console.log(`Email sent to ${config.emailTo} with ${attachments.length} attachment(s).`);
  return true;
}
