# QNS Auto Registration (Tampermonkey Userscript)

Auto-registers for **Pendaftaran Terapi Quantum Nur Syifa (QNS)**.

## Flow
1. Open https://linktr.ee/QNS_Adiyusman. The script clicks **PENDAFTARAN TERAPI QUANTUM NUR SYIFA (QNS)** and opens it in the same tab.
2. The form opens. It is a Google Apps Script web app shown inside a `*-script.googleusercontent.com` iframe.
3. While the status says `PENDAFTARAN BELUM DIBUKA`, `DITUTUP`, or `KUOTA PENUH`, the script calls the page's own `refreshPublic()` every 1.5 seconds to check again. It does not reload the page.
4. Once the status is `PENDAFTARAN DIBUKA` and a date is listed, it fills in:
   - **Nama Pasien**: `Rohmat Dasuki`
   - **Jenis Kelamin**: `Laki-laki`
   - **Tanggal Terapi**: the first available date
   - **Alamat Lengkap**: `kp.cinunuk hilir rt 002 rw 004 ds.cinunuk kec.wanaraja kab. garut`
   - **Pilihan Keluhan**: `Lainnya`
5. It clicks **KIRIM PENDAFTARAN**. If the server rejects the submission, for example because the quota ran out, it tries again up to 3 times.
6. When it shows `PENDAFTARAN BERHASIL`, the badge shows the register number (`QNS-xxxxx`) and the script stops.

## Setup
1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. **Chrome / Edge / Brave:** go to `chrome://extensions`, then Tampermonkey, then **Details**, and turn on **Allow User Scripts**. On older Chrome versions, turn on **Developer mode** instead.
3. Click the Tampermonkey icon, then **Create a new script**. Paste in [`qns-auto-register.user.js`](./qns-auto-register.user.js) and save.
4. Open https://linktr.ee/QNS_Adiyusman before 06.00 WIB and leave the tab open.

## Config
Edit the `CONFIG` object at the top of the script:
- `autoSubmit: false` fills the form but does not submit. Use this to test it.
- `pollIntervalMs` sets how often the status is checked again. The default is 1500 ms.

> Registration opens at **06.00 WIB**, Sunday through Wednesday (one day before the therapy date).
