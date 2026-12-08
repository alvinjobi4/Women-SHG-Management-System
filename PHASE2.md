# Phase 2 installation, rollout, and demonstration

The member app and the NGO portal use the same Express API and SQLite database. The portal's existing groups, members, ledgers, reports, and direct administrative entries remain available. Use the demonstration database for training and verification.

Phase 1 used React with Vite and Tailwind for the portal, Prisma with SQLite for records, and bcrypt-backed JWT sign-in. Savings, loans, repayments, and transactions were linked to existing group and member IDs. The API had admin sign-in without route-level role enforcement. It stored amounts as floating-point rupees and wrote individual ledger records in separate steps. Phase 2 keeps the original table relationships and portal contracts, scopes member access to the member linked to the account, and puts ledger updates in a single database transaction.

## Architecture and implementation plan

1. Establish the Phase 1 SQLite schema as a migration baseline. Convert rupees to integer paise in a data-preserving migration and preserve the existing admin API's rupee response format.
2. Add ADMIN and MEMBER authorization, member-linked accounts, private receipt storage, and a single transactional posting layer for both manual entries and approved requests.
3. Add the Requests & Approvals workspace to the existing React portal. Connect receipt review, posting, disbursement, account management, notifications, and audit records.
4. Connect the Android-first Expo app to the same API. Provide English and Kannada screens and a durable, per-account on-device submission queue.
5. Verify a fresh install, a Phase 1 upgrade, role and record isolation, concurrent decisions, and complete savings, loan, and repayment workflows using fictional data.

## Local setup

Use Node.js 22.13 or later. Development and verification used Node.js 24. Expo targets SDK 54, Android 7 or later, and iOS 15.1 or later. Use an SDK 54-compatible Expo Go client or a development build. [Expo SDK compatibility](https://docs.expo.dev/versions/v54.0.0/)

Install from the project root.

```powershell
npm run install:all
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

If `backend/.env` already exists, keep it and edit the values below. Put the generated value in `JWT_SECRET`. For a fresh local database, set `DATABASE_URL="file:./demo.db"` and keep `PORT=5000`. Prisma resolves the relative SQLite path from `backend/prisma`. Use a filename that does not already contain data.

```powershell
# Create an empty SQLite file for Prisma on a fresh installation.
node -e "new (require('node:sqlite').DatabaseSync)('backend/prisma/demo.db').close()"
npm run db:setup
$env:SHG_DEMO_SEED = 'true'
npm run seed --prefix backend
Remove-Item Env:SHG_DEMO_SEED
npm run dev
```

The browser portal is at `http://localhost:5173` and the API is at `http://localhost:5000/api`. If you want the optional demo credential button in the development portal, set `VITE_SHOW_DEMO_LOGIN=true` in `frontend/.env.local` and restart Vite.

- Admin demo login is `admin@womenshg.org` with password `admin123`.
- Member demo login is `member@example.test` with password `member-demo-2026`.

The seeder requires explicit opt-in and an empty, migrated, non-production database. It inserts fictional data in one database transaction. Use a separate database file for each clean demo.

### Start the mobile app

Copy `mobile/.env.example` to `mobile/.env` and set `EXPO_PUBLIC_API_URL`, including `/api`. Android Emulator uses `http://10.0.2.2:5000/api`. A physical device on the same network uses the Windows host's LAN IP. An iOS Simulator on the same Mac as the API can use `http://localhost:5000/api`. Check that the phone can reach the backend port through the host firewall.

```powershell
npm run dev:mobile
```

Open the QR code with an SDK-compatible Expo client, or run `npm run android --prefix mobile` with an Android emulator connected. Windows supports Metro bundling for iOS. An iOS simulator or native local build requires macOS and Xcode.

## Upgrade an existing Phase 1 SQLite database

1. Stop the Phase 1 API so there are no writes during the upgrade. Create a consistent backup of the SQLite database and test the migration on a copy first. If the database has a write-ahead log, use SQLite's backup command or `VACUUM INTO` for a consistent copy.
2. Point `backend/.env` at the database being upgraded. Use the commands below if it already has the Phase 1 tables and has never used Prisma migrations. Run them from `backend`. A fresh database uses only `migrate deploy`.

```powershell
npx prisma migrate resolve --applied 20260911000000_phase1_baseline
npx prisma migrate deploy
npm run prisma:generate
npm run build
```

3. Validate group and loan counts, compare a handful of known balances with Phase 1 in rupees, and sign in with an existing administrator. The migration preserves record IDs, relationships, and password hashes. It rounds historical fractions to the nearest paise and aborts if a value exceeds the database's supported range. Existing sessions must sign in again.
4. Start Phase 2 against the migrated database. If you need to roll back, stop Phase 2 and restore the Phase 1 database backup together with the Phase 1 application.

Use the migrations for both setup and upgrades. A schema-only push skips the rupee-to-paise conversion. Available group funds now reflect cash posted to the ledger, so some balances will differ from the Phase 1 calculation even though the underlying records are preserved.

## Financial workflow and operating decisions

- Savings and repayments require a JPEG or PNG image up to 2 MB and a bank or cash receipt reference. The administrator opens the image and verifies it before posting the payment. A monthly contribution is unique per member and month. A pending savings request also blocks a direct admin entry for that member and month.
- Loan approval records the approved terms without reserving funds or touching the ledger. The NGO confirms disbursement after handing over the money outside the application. Disbursement checks current group funds. The loan principal is deducted at this point.
- Available funds are verified savings plus verified repayments minus loan principal disbursed, with a floor of zero. The default interest is 1% flat on principal, rounded to the nearest paise. Administrators can update the rate and member loan limit in Settings. Loan approvals retain their quoted rate if the default changes.
- A repayment can settle exactly the remaining balance. Review checks the current balance again, so two pending repayments cannot cause an overpayment. Request approval and loan disbursement each commit the request status, ledger changes, audit log, and notification together.
- The mobile outbox retries temporary errors with its original request ID. The server checks both the ID and the submitted payload. It also rejects duplicate images by exact content and normalized payment references within a group under review or already posted. A rejected payment may be corrected and resubmitted. Direct administrative entries are for payments the NGO records separately. Reconcile them against member submissions before posting.
- Mobile drafts and receipt files are stored in the device's app sandbox, scoped to the member and API address. The login token is stored in Expo SecureStore. The app uploads queued work when it is open and reachable, on reconnection, and when it returns to the foreground. Explicit sign-out ends access on that device while retaining saved drafts for the same member to recover at the next sign-in.
- Notifications are in-app. The portal shows new submissions and the member app shows review and posting events. Admin-entered purposes and rejection reasons appear as typed. The interface and status messages support both languages.
- No banking credentials, payment initiation, or payment gateway are required.

### Shared API routes

- `POST /api/auth/login` accepts email, password, and the requested role. Clients pass the returned token in the Authorization bearer header. `GET /api/auth/me` resolves the current account.
- `/api/member/dashboard`, `/api/member/transactions`, and `/api/member/requests` use the signed-in member identity. The client submits a stable UUID in `clientId` with an integer `amountPaise`. A successful replay returns the existing request.
- `/api/admin/requests` supports status and type filters. Admin actions on `/api/admin/requests/{id}/decision` are `VERIFY_RECEIPT`, `APPROVE`, `DISBURSE`, and `REJECT`. The last action requires a reason. Receipt images are available only through the admin receipt endpoint.
- `/api/admin/member-accounts` lists member login status. Updating a login invalidates its current sessions. `/api/admin/audit` lists decisions, account changes, settings changes, and direct financial postings. `/api/notifications` returns only the signed-in user's notifications.
- The existing admin API still accepts and displays rupees. The SQLite columns and Phase 2 monetary fields store paise. Each stored monetary value supports up to ₹21,474,836.47.

## Demonstrate the workflow

1. Sign into the demo member app. Switch between English and Kannada and check the verified savings and loan balance. Submit savings for an unpaid month with a fictional photo and reference. To show reconnect, save and queue it in airplane mode, then turn connectivity back on with the app open. Use a distinct reference for each payment.
2. Sign into the portal. Open **Requests & Approvals**, inspect the submitted receipt, choose **Verify receipt**, then **Approve and post payment**. Refresh the member app and confirm the savings and activity views update.
3. Submit a small loan. In the portal, choose **Approve loan**. Check that balances are unchanged. Filter for **Awaiting disbursement**, select **Record disbursement**, and confirm. Check the member's outstanding balance and group's available funds.
4. Submit a partial or full repayment of that loan with a different fictional receipt. Verify and post it. Confirm the remaining balance and the transaction in both applications. Reject another request with a fictional reason and check the member view.
5. In **Member accounts**, create or manage a login. In **Notifications** and **Audit log**, confirm that request events and decisions were recorded.

## Deploy

1. Run `npm ci` in the backend and frontend projects. Install the backend's development dependencies during the build so Prisma and TypeScript are available. Generate the Prisma client, apply the migrations against the persistent database, and build both apps with `npm run build`.
2. Run the backend with `NODE_ENV=production`, `DATABASE_URL`, and a private `JWT_SECRET` of at least 32 bytes. Serve `frontend/dist` behind HTTPS with SPA fallback to `index.html`. Forward `/api/*` to the Node server. Under a trusted reverse proxy, set `TRUST_PROXY_HOPS` to the actual hop count, and set the upload limit above 3 MB. A separate web origin needs `VITE_API_URL` at build time and a matching backend `CORS_ORIGINS` allowlist.
3. Configure backups and file permissions for the database, including the private receipt BLOBs. Use one API instance with persistent local storage for this SQLite deployment. Keep demo credentials and data out of the production database.
4. For a new installation, set `SHG_ADMIN_NAME`, `SHG_ADMIN_EMAIL`, and `SHG_ADMIN_PASSWORD` using the deployment secret store, then run `npm run admin:provision --prefix backend`. An existing administrator password can be rotated with `npm run admin:provision --prefix backend -- --rotate`. Remove the temporary provisioning variables afterwards. Configure individual member accounts from the portal.
5. Set the HTTPS API base URL as the EAS build environment's `EXPO_PUBLIC_API_URL`, and set the Android application ID and iOS bundle ID to identifiers your NGO controls. From `mobile`, run `eas build:configure` for the NGO's Expo project, then `eas build --platform android --profile preview` for an internal APK. An iOS build needs Apple signing credentials and a registered test device or TestFlight distribution. [Expo EAS Build](https://docs.expo.dev/build/introduction/)

## Verification commands

```powershell
npm test
npm run build
npm run typecheck --prefix mobile
cd mobile
npx expo export --platform android --platform ios
```

Backend automated tests create their own disposable fictional SQLite fixture and cover migration, role and ownership guards, duplicate submissions and approvals, loan terms, funds, receipt review, repayment limits, notices, audit logs, and account revocation. Mobile automated tests cover paise parsing, stable offline replay payloads, and retry classification. Device sign-in, receipt selection, airplane-mode recovery, and Kannada presentation should also be checked on the NGO's demonstration device.
