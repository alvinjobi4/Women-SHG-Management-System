# Women Self-Help Group (SHG) Management System

A Service Learning project at Christ (Deemed to be University) for NGOs that coordinate women's self-help groups. It brings pooled savings, internal loans, disbursements, and repayments into a shared ledger so members can see their balances and coordinators can reconcile payments.

## What it does

- **Member app** — English and Kannada interfaces, personal balances and transaction history, savings and repayment submissions, loan requests, receipt photos, offline drafts, and in-app notifications.
- **Admin portal** — group and member management, monthly contribution tracking, receipt review, approval and rejection, separate loan disbursement, member login management, audit records, reports, and CSV exports.
- **Financial workflows** — administrators verify savings and repayment receipts before posting. Loan approval records terms. A separate disbursement action checks current group funds and updates the ledger.

## Architecture and stack

The React admin portal and Expo member app connect to a shared Express JSON REST API. The API authenticates and authorizes requests, applies business rules, and uses Prisma to store records in SQLite. The web client proxies API requests through Vite in development. The mobile client uses a configured API address and persists queued requests locally.

- **Web:** TypeScript, React, React Router, Vite, Tailwind CSS, Recharts.
- **Mobile:** TypeScript, React Native, Expo SDK 54, SecureStore, AsyncStorage, Expo FileSystem, ImagePicker, ImageManipulator, and NetInfo. Android and iOS build targets are configured.
- **Server and storage:** Node.js, Express, Prisma, SQLite, Zod, bcrypt, and JWT.
- **Development:** npm, TypeScript, Prisma migrations, Node's test runner, and Expo EAS build profiles.

## Engineering highlights

- **Atomic financial posting.** Posting, balance changes, request state, audit records, and notifications commit together. The ledger acquires a SQLite write lock before reading balances for posting.
- **Idempotent offline synchronization.** The member app keeps a stable request ID through retries. The server compares the ID and payload hash and checks duplicate contribution periods, receipt content, and payment references.
- **Role-based access control.** The API enforces administrator and member roles, scopes members to their own records, checks account state, and invalidates sessions after account changes.
- **Receipt verification.** Receipt images are limited to 2 MB and available only to authenticated administrators. Administrators review them before posting savings or repayments.
- **Financial data integrity.** Monetary fields use integer paise. The API checks funds at disbursement and revalidates the outstanding balance at repayment. Flat interest starts at 1% and is configurable. The migration preserves record IDs and legacy admin API amounts in rupees.

## Run a local demo

Use Node.js 22.13 or later. The commands below use Windows PowerShell. From the repository root:

```powershell
npm run install:all
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
$env:DATABASE_URL = 'file:./demo.db'
$env:JWT_SECRET = node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
node -e "new (require('node:sqlite').DatabaseSync)('backend/prisma/demo.db').close()"
npm run db:setup
$env:SHG_DEMO_SEED = 'true'
npm run seed --prefix backend
Remove-Item Env:SHG_DEMO_SEED
npm run dev
```

The seed command requires an empty, migrated demo database. After the first setup, restart with `DATABASE_URL`, `JWT_SECRET`, and `npm run dev` set as above. The web portal is at [localhost:5173](http://localhost:5173), and the API health endpoint is at [localhost:5000/api/health](http://localhost:5000/api/health).

- **Fictional admin login:** `admin@womenshg.org` with `admin123`.
- **Fictional member login:** `member@example.test` with `member-demo-2026`.

The demo seed uses synthetic contacts. Local database files and receipt images are excluded from Git. For a database from Phase 1, follow the [data-preserving upgrade procedure](PHASE2.md#upgrade-an-existing-phase-1-sqlite-database).

### Open the mobile app

Copy [mobile/.env.example](mobile/.env.example) to `mobile/.env` and set `EXPO_PUBLIC_API_URL`, including `/api`. Use `http://10.0.2.2:5000/api` for Android Emulator or the laptop's LAN IP for a physical Android device on the same network. Check the API health endpoint from the device before signing in.

```powershell
cd mobile
npx expo start --go --lan
```

Use an SDK 54-compatible Expo Go client on Android or a development build. Physical iOS testing requires a compatible signed build. See the [mobile and deployment guide](PHASE2.md).

## Security and release scope

Passwords are bcrypt-hashed. The server validates the JWT issuer, expiry, and account token version. Mobile session credentials use SecureStore. The admin portal stores its session token in browser storage. Configure a private JWT secret, HTTPS, database file permissions, and backups for a real deployment. The application records financial activity and review decisions. It does not initiate banking or payment transfers.

EAS build profiles and deployment instructions are provided. A hosted environment or app-store release is not part of this repository.

## Testing

```powershell
npm test
npm run build
npm run typecheck --prefix mobile
cd mobile
npx expo export --platform android --platform ios
```

Backend tests use isolated fictional SQLite databases to cover migrations, access controls, concurrent approvals, duplicate submission handling, disbursement, repayment limits, notifications, and account revocation. Mobile tests cover paise parsing, replay payloads, and retry rules. The [Phase 2 guide](PHASE2.md#demonstrate-the-workflow) includes an end-to-end demo walkthrough.
