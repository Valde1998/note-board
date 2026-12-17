# Note Board

Valdemar Degn Thyboe Christensen (`Valde1998`) · Individual Full-stack exam project

[GitHub repository](https://github.com/Valde1998/note-board) · [Official assignment](https://ek.itslearning.com/main.aspx?CourseID=7577&ElementID=1581629&ElementType=131072)

Note Board is a small app for shared notes and reminders. Users can register, log in and edit their name and bio. The web app can create, read, edit and delete notes. The mobile app can read, search and filter the same notes. Reminders show a due date; they do not send notifications.

[Start](#daily-start) · [Setup](#first-time-setup) · [Code flow](#follow-one-save) · [Structure](#structure) · [API](#api) · [Checks](#checks) · [Hosting](#hosting) · [AI](#ai-assistance)

## Try it

[Open Note Board](https://notes.35.214.235.227.sslip.io) · [Download Android APK](https://notes.35.214.235.227.sslip.io/note-board.apk)

iPhone: [open the Expo Go QR code](https://qr.expo.dev/eas-update?projectId=17cec8e7-82c3-4334-b79e-08c3ceb54920&branchId=01a27c19-51e1-7fca-aeff-76bf809f5dba). Sign in to Expo Go with the project's account (`valdemar98`), scan with Camera and open in Expo Go. This hosted preview uses the public API and works without a local Expo server or the computer's Wi-Fi. Expo Go previews require project membership; the Android APK is the public mobile download for reviewers.

Local web: http://localhost:3300 · API: http://localhost:4200

Demo accounts: `alice@example.com` and `bob@example.com`, both with password `NoteBoard123!`. All logged-in users can read all notes. Only a note's owner can edit or delete it. There is one user role and no admin account. Passwords are hashed with bcrypt. JWTs stay in client memory and expire after 30 minutes; reloading the web page requires another login.

## Daily start

On this configured computer, make sure PostgreSQL is running. Open terminals in this checkout, then run:

API terminal:

```powershell
cd backend
npm start
```

Web terminal:

```powershell
cd web
npm start
```

Mobile terminal, when needed:

```powershell
cd mobile
npm start
```

Open http://localhost:3300. After changing backend or web code, run `npm run build` in that folder before restarting it. Run `npm ci` if its lockfile changes. Database creation and seeding are first-time steps.

## First-time setup

Use Node.js 24 and PostgreSQL 17. From the project root, create a separate database and copy the example files. Keep any existing configured environment files.

```powershell
createuser -h localhost -U postgres --pwprompt note_board
createdb -h localhost -U postgres -O note_board note_board
psql -h localhost -U note_board -d note_board -f database/schema.sql
Copy-Item backend/.env.example backend/.env
Copy-Item web/.env.example web/.env.local
Copy-Item mobile/.env.example mobile/.env
```

Set `DB_PASS` and a random `JWT_SECRET` of at least 32 characters in `backend/.env`. The examples use API port 4200 and web port 3300. Keep environment files out of Git.

```powershell
cd backend
npm ci
npm run build
npm run seed
cd ../web
npm ci
npm run build
cd ../mobile
npm ci
```

Seed adds Alice, Bob and two example notes if they are missing. It preserves existing data and refuses to replace an existing demo account's different password.

For Expo Go on a phone, join the computer's Wi-Fi and set `EXPO_PUBLIC_API_URL` in `mobile/.env` to the computer's IPv4 address with port 4200. Restart Expo after changing it. `localhost` on a phone means the phone itself. For a hosted build, use the public HTTPS API URL instead.

## Structure

| Folder | Purpose |
| --- | --- |
| `web/` | Next.js page, small form components, API helper and types |
| `mobile/` | React Native/Expo login, note list, filters and details |
| `backend/src/auth/` | Registration, login, profile and JWT guard |
| `backend/src/notes/` | Note/tag entities, DTO, controller and service |
| `database/` | PostgreSQL schema and container initialisation |
| `bruno/` | Ordered requests for login, CRUD and two-user access checks |

Both clients call the same NestJS REST API: controller → DTO validation → service → TypeORM repository → PostgreSQL. The guard checks the JWT and current user. The service checks ownership using the token's user ID. Clients cannot choose another owner. Note and tag changes are saved in one transaction.

`users` has a one-to-many relation to `notes` through `owner_id`. `notes` and `tags` have a many-to-many relation through `note_tags`. Its composite primary key prevents duplicate pairs. Deleting a note deletes its join rows, while shared tags remain available. Automatic TypeORM schema changes are disabled.

API/TypeScript fields use camelCase; SQL uses snake_case. Nest files follow names such as `notes.service.ts`. React components use PascalCase. Dates are stored with time zones and shown in the device's local time.

### Follow one save

Start here to understand the main flow:

```mermaid
sequenceDiagram
    participant Web as Web form
    participant API as NestJS API
    participant DB as PostgreSQL
    Web->>API: POST or PUT with token and note
    API->>API: Check login, input and owner
    API->>DB: Save note and tags with TypeORM
    DB-->>API: Saved data
    API-->>Web: Saved note as JSON
    Web->>Web: Update the list on screen
```

1. [NoteForm.tsx](web/app/components/NoteForm.tsx) collects the title, content, date and tags.
2. `saveNote` in [page.tsx](web/app/page.tsx) sends POST or PUT through [api.ts](web/app/lib/api.ts).
3. [notes.controller.ts](backend/src/notes/notes.controller.ts) receives the request. The guard checks login and the DTO validates input.
4. [notes.service.ts](backend/src/notes/notes.service.ts) checks the owner and saves the note and tags in one transaction.
5. TypeORM maps the entities to the tables in [schema.sql](database/schema.sql). The API returns the saved note to the page, which adds it to the list or replaces the old version.

Saving uses one POST or PUT request. Deleting uses one DELETE request and removes the note from the list on screen. There is no extra GET after either action. Refresh loads changes made by other users. The mobile app reads the same data with GET `/notes`.

PostgreSQL saves the data before the API responds. React state then holds the notes shown on screen. Reloading the page clears the login and cached list; the saved notes remain in the database.

A DTO lists the rules for incoming fields. A TypeORM repository provides methods such as `find` and `save` for working with a table.

Registration and login first store the returned session, then load the notes. If loading fails, the user can retry with Refresh. Web and mobile requests time out after 15 seconds and show a readable connection error.

## API

Send JSON. Protected routes require `Authorization: Bearer <token>`.

| Method | Route | Access | Body/result |
| --- | --- | --- | --- |
| POST | `/auth/register` | Anyone | name, email, password → token and user |
| POST | `/auth/login` | Anyone | email, password → token and user |
| GET | `/auth/me` | Logged in | Current user's id, name, email and bio |
| PUT | `/auth/me` | Logged in | name, bio → updated user |
| GET | `/notes` | Logged in | Shared notes, owners and tags |
| GET | `/notes/:id` | Logged in | One note |
| POST | `/notes` | Logged in | Note fields → new note |
| PUT | `/notes/:id` | Owner | Note fields → updated note |
| DELETE | `/notes/:id` | Owner | No body → 204 |
| GET | `/tags` | Logged in | Available tags |

Note fields are `title` (1–100 characters), `content` (1–2000), `kind` (`NOTE` or `REMINDER`), `dueAt` and `tags` (up to five names, each 1–30 characters). Tags are trimmed, lowercased and deduplicated. A reminder needs an ISO date/time with a time zone, such as `2027-01-06T14:00:00Z`. An ordinary note stores `dueAt: null`.

Errors include invalid input 400, missing/expired login 401, wrong owner 403, missing note 404 and duplicate email 409. Responses never include password hashes or other users' email addresses.

## Checks

API tests use only a separate database. Create `note_board_test`, owned by `note_board`, and apply `database/schema.sql` to it. Copy `backend/.env.test.example` to `backend/.env.test`, set its password and test JWT secret, and keep `DB_NAME=note_board_test`, `PORT=4201` and `ALLOW_TESTS=true`. Then run `npm test` in `backend/`. The test runner refuses a database name without the `_test` suffix.

Web: `npm run typecheck` and `npm run build`. Mobile: `npm run typecheck`, `npm run export` (Android) and `npm run export:ios`. Exports verify bundles; they do not replace a physical device test. Bruno's Local collection runs in order and removes the note it creates.

Passed: six API test groups covering authentication/profile, validation/shared tags, ownership, restart persistence, cascading delete and invalid reminder dates; web typecheck/build; mobile typecheck and Android/iOS exports. Browser checks passed registration, login, create/edit, reminder dates, search, tags, My notes, profile and shared reading as another user. Only owners see edit/delete controls. Public HTTPS login/Refresh and API checks also passed, including rejected edits/deletes by another user. Synthetic test data was removed and the two demo notes remain. Valdemar confirmed that the hosted Expo Go preview opens on his iPhone and that login, shared notes and Refresh work against the public API. The APK has not been installed on a physical Android device.

Production dependency checks found no critical or high vulnerabilities after a targeted cross-spawn lockfile update. Three moderate findings remain in the backend's TypeORM/glob dependency chain. Web has no reported findings.

## Hosting

`compose.production.yml` starts PostgreSQL, API and web as a separate `note-board` Compose project. Copy root `.env.example` to `.env`, replace its secrets and set the public web origin and API URL before building:

```bash
docker compose -f compose.production.yml build
docker compose -f compose.production.yml up -d db
docker compose -f compose.production.yml run --rm api npm run seed
docker compose -f compose.production.yml up -d
```

The database has a named volume and no public port. App ports bind to server loopback; a reverse proxy must provide public HTTPS. The backend and web containers run as non-root users. Keep the database volume when restarting. `down -v` deletes it.

The current deployment uses the existing Google Cloud Ubuntu server and its Caddy proxy. Note Board is a separate `note-board-prod` Compose project. Caddy serves the web at `https://notes.35.214.235.227.sslip.io` and strips `/api` before forwarding to API port 4200. Web port 3300 is loopback-only. The database volume is separate from the server's other apps.

`mobile/eas.json` has an Android preview APK profile, linked to [@valdemar98/note-board](https://expo.dev/accounts/valdemar98/projects/note-board). Its preview `EXPO_PUBLIC_API_URL` is the public Note Board HTTPS API. [The build](https://expo.dev/accounts/valdemar98/projects/note-board/builds/aef18449-2fac-4ede-8ca4-af29a5c2d769) finished within the verified free quota. The actual upload archive excluded private environment files, caches and dependencies. The downloaded APK passed ZIP checks and contains the correct package name and public API URL. Its server copy is also available through Caddy, so the download does not depend on Expo's expiry date. Physical installation/runtime testing remains open. For another build, check the free quota and run `npx eas-cli@27.11.0 build --platform android --profile preview` from `mobile/`.

For iPhone testing, `expo-updates` and an iOS runtime setting provide a hosted Expo Go preview. It was published on the separate Expo branch `iphone-preview` using the free plan. The iOS export was checked to contain the public HTTPS API URL. To publish a new iPhone preview, run `npx eas-cli@27.11.0 update --branch iphone-preview --platform ios --environment preview --message "Describe the change"` from `mobile/`. The command exports and uploads the mobile bundle; it does not start a development server. The QR code above opens the latest iPhone preview from that branch.

## AI assistance

OpenAI Codex assisted substantially with the implementation, configuration, checks and documentation. Work was divided into database/API, web and mobile changes, followed by review and integration checks. Valdemar must review the code and be able to explain and change it at the exam.

For further AI work, read the assignment, this README and `AGENTS.md`. Keep changes small, review the diff, use the isolated test database and run checks relevant to the change. Update the documented behaviour and test status. Never commit secrets or submit the exam assignment automatically.
