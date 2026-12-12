# QNS Auto Registration (Tampermonkey Userscript)

Tampermonkey userscript to automatically monitor the Quantum Nur Syifa (QNS) registration page, refresh while registration is closed, fill all required fields, and click **Kirim Pendaftaran**.

## What It Does
1. **Auto-Refresh While Closed**: Checks for `PENDAFTARAN BELUM DIBUKA` or an empty **Tanggal Terapi** dropdown. If closed, reloads every `1.5s`.
2. **Auto-Fill Form**:
   - **Nama Pasien**: `Rohmat Dasuki`
   - **Jenis Kelamin**: `Laki-laki`
   - **Tanggal Terapi**: First available date option (skipping `Pilih tanggal terapi`)
   - **Alamat Lengkap**: `kp.cinunuk hilir rt 002 rw 004 ds.cinunuk kec.wanaraja kab. garut`
   - **Pilihan Keluhan**: `Lainnya`
3. **Auto-Submit**: Clicks **Kirim Pendaftaran** immediately and sets a `sessionStorage` guard to avoid duplicate submissions in the same tab.

## Setup
1. Install the [Tampermonkey](https://www.tampermonkey.net/) browser extension.
2. Create a new script in Tampermonkey and paste the contents of [`qns-auto-register.user.js`](./qns-auto-register.user.js).
3. Replace the `@match` URL at the top of the script with your exact registration link:
   ```js
   // @match        https://your-actual-registration-link/*
   ```
4. Save the script (`Ctrl+S` / `Cmd+S`) and open the registration link.

> **Note:** To re-run the script in the same browser tab after a submission, open DevTools Console and run `sessionStorage.removeItem('qns_auto_register_submitted_v1')` or open a new tab.
