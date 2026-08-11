
## Password reset & password change (v8.8)

- Password recovery uses **Netlify Identity**, not Neon.
- "Lupa password" sends the recovery email through Netlify Identity.
- The recovery link is handled by `CallbackHandler`, then opens `/reset-password`.
- The new password is written only through Netlify Identity's `user.update({ password })`.
- Passwords, recovery tokens, and JWTs are **never** sent to Google Sheets.
- Google Sheets receives only password event audit data in `Password History`.
- `GOOGLE_SCRIPT_URL` remains server-side only in the Netlify environment variable.

# SIDIKBank — Digital Banking Simulator

A full-featured digital banking simulator built with TanStack Start, Netlify Identity, and Netlify Database. Simulates real bank operations including transfers, QRIS payments, transaction history, fraud detection, and account management.

## Features

- **Login & Registration** — Email/password authentication via Netlify Identity
- **Dashboard** — Balance overview, quick actions, and recent transactions
- **Transfer Simulator** — Real-time account lookup and fund transfers with fraud detection
- **QRIS Payment** — Animated QR code simulator with merchant selection
- **Transaction History** — Filterable, searchable full transaction log
- **Profile Management** — Editable user profile with security status

## Tech Stack

- **Framework**: TanStack Start (React + Vite, SSR)
- **Auth**: Netlify Identity (`@netlify/identity`)
- **Database**: Netlify Database (Postgres) via Drizzle ORM (`drizzle-orm@beta`)
- **Styling**: Tailwind CSS + inline styles (dark navy banking theme)
- **Charts**: lucide-react icons

## Local Development

```bash
npm install
netlify dev --port 8889
```

> **Note**: Netlify Identity authentication only works when deployed to a Netlify environment. It does not function on localhost.

## Deploy

Push to your Netlify-connected repository. The database migrations run automatically at deploy time.

## Google Sheets mutation logging

The Google Sheets path is deliberately independent of the banking database.

Flow:

`Transfer/QRIS success -> browser -> /.netlify/functions/googleSheetsLogger -> Google Apps Script /exec -> Google Spreadsheet`

The `googleSheetsLogger` Netlify Function does not import Drizzle, Neon, Netlify DB, or any banking database module. It only reads `GOOGLE_SCRIPT_URL` and forwards the POST body to Google Apps Script.

The transaction functions no longer call Google Sheets directly. After a successful transaction response, the Transfer/QRIS UI sends the mutation to the standalone Netlify logger. A Google Sheets failure is logged in the browser and does not change the banking transaction result.

Required Netlify environment variable:

`GOOGLE_SCRIPT_URL=https://script.google.com/macros/s/REPLACE_WITH_YOUR_DEPLOYMENT_ID/exec`

Test the logger with a browser GET:

`/.netlify/functions/googleSheetsLogger`

It should return `Google Sheets Logger aktif`.


### Apps Script event compatibility

The Netlify bridge now always supplies the `event` field required by the Apps Script.
`TRANSFER`, `QRIS`, `LOGIN`, and `REGISTRASI` are passed through; `DEPOSIT` and
`WITHDRAW` are represented as `MUTASI`, matching the Apps Script allow-list.

### Fix error `GOOGLE_SCRIPT_URL belum dikonfigurasi`

Error ini bukan berasal dari Google Sheets code. Netlify Function memang membutuhkan URL
Web App Google Apps Script agar dapat meneruskan data ke spreadsheet.

Set **Environment variable** di Netlify (bukan di `netlify.toml`):

- Key: `GOOGLE_SCRIPT_URL`
- Value: URL Web App Apps Script yang berakhiran `/exec`
- Jangan memasukkan `GOOGLE_SCRIPT_URL=` ke dalam value.
- Setelah menyimpan variable, lakukan **Deploy site** ulang.

Contoh value:

`https://script.google.com/macros/s/REPLACE_WITH_YOUR_DEPLOYMENT_ID/exec`

File `.env.example` disertakan sebagai template. Jangan commit URL deployment yang bersifat
rahasia jika project Anda memiliki kebijakan keamanan internal.

Jika variable belum tersedia, function sekarang mengembalikan HTTP `503` dengan pesan yang
jelas dan **tidak lagi melempar exception stack trace `ERROR`**. Logging Google Sheets tetap
dilewati sampai variable dikonfigurasi. Transaksi bank tidak dibatalkan oleh kegagalan logger.

### Netlify environment variable

Set `GOOGLE_SCRIPT_URL` in Netlify with the value being only the `/exec` URL
(not `GOOGLE_SCRIPT_URL=` plus the URL). After changing an environment
variable, trigger a new deploy because functions receive environment values
at deploy/runtime configuration time.

The Netlify function intentionally has no hard-coded Apps Script fallback.
This prevents an old/stale deployment URL from silently receiving logs. The
`GOOGLE_SCRIPT_URL` environment variable must point to the current `/exec` URL.

### Transfer account-name lookup fix

The Transfer page no longer requests the missing `/api/account/:accountNumber`
endpoint. It now calls the existing authenticated `lookupAccount` server
function from `src/lib/transactions.ts`, so the "Gagal mengambil nama rekening"
error caused by the missing API route is fixed. Account numbers are normalized
to digits and the lookup button requires exactly 11 digits.

## Google Sheets Logger v8.3 fix

The Google Apps Script logger previously failed with:

`TypeError: Cannot read properties of null (reading 'getSheetByName')`

The root cause is that `SpreadsheetApp.getActiveSpreadsheet()` may return `null`
when the Apps Script is executed as a Web App. A standalone Web App must open
the target spreadsheet explicitly.

This package now includes `google-apps-script/Code.gs`, which uses the
`SPREADSHEET_ID` Script Property and safely creates/uses the `TRANSFER`,
`QRIS`, `LOGIN`, `REGISTRASI`, and `MUTASI` sheets.

The Netlify Google Sheets bridge was also fixed so an Apps Script HTTP 200 with
`{"success":false}` is correctly reported as a failed logger operation.



## REGISTRASI Google Sheets

Setiap pendaftaran yang diterima Netlify Identity dicatat ke sheet `REGISTRASI`.
Logging bersifat non-blocking: jika Google Sheets sedang bermasalah, akun tetap
berhasil didaftarkan dan error logger ditulis ke console.


### Google Apps Script v8.8.1
Update the Apps Script Web App to the included `google-apps-script/Code.gs`. The previous deployed logger version 8.7 rejected PASSWORD events. v8.8.1 explicitly recognizes password audit events.

## Password reset / change (v8.8.4)

Password changes are now performed server-side by Netlify Identity through `netlify/functions/change-password.mts`.
The browser no longer calls `user.update(...)` from `@netlify/identity`, because `getUser()` in the current `@netlify/identity` API returns user data rather than a mutable GoTrue User instance.

Flow:
- Recovery email/token is handled by Netlify Identity.
- Browser calls `/.netlify/functions/change-password`.
- Netlify Function verifies the current Identity session and updates only that user's password using `admin.updateUser()`.
- Password itself is never sent to Google Sheets or Neon.
- The function sends only an audit event (`PASSWORD_RESET` / `PASSWORD_CHANGE`) to `GOOGLE_SCRIPT_URL`.


## Password logger deployment check (v8.8.7)

If Netlify forwards `"event":"PASSWORD"` but Google Apps Script returns
`"version":"8.8.5","error":"Event tidak valid: PASSWORD"`, the Apps Script Web App
deployment is stale. Deploy the included `google-apps-script/Code.gs` as a new
Web App version and verify `/exec` reports `version: "8.8.7"` before testing again.
