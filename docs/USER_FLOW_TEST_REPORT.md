# Hotel Booking System — User Flow Test Report

**Student:** Sachkov Ilya  
**Student ID:** 24B032008  
**Assigned area:** Architecture & Security; user flow testing  
**Test date:** 4 December 2026 (Asia/Qyzylorda)  
**Baseline:** Git commit `1c48ede`, plus the new user-flow test in this submission.

## 1. Purpose and scope

The purpose of this activity was to verify that a guest can complete a connected hotel-booking journey and that the system preserves access control, availability, booking status and payment history throughout that journey. Administrator workflows were also reviewed because room management, the occupancy calendar and reporting form part of my assigned responsibilities.

The executed journey is an **API integration user-flow test** using the real FastAPI routes and a migrated PostgreSQL database. HTTP requests are delivered through HTTPX's ASGI transport. This exercises application handlers and database operations without launching a network server. It does not prove that every browser button, navigation transition, modal or download works. Browser acceptance steps are supplied separately and remain unexecuted in this activity.

## 2. Environment and preparation

- Repository: `E:\Projects\uni\Hotel-booking-system`.
- Backend: Python virtual environment, FastAPI, SQLAlchemy Core, databases and asyncpg.
- Database: PostgreSQL 17 through the project's Docker Compose database service.
- Dedicated test database: `hotel_flow_20261204`; migrations applied through `0007_profile_and_password_reset`.
- Frontend: React, Vite, Node.js test runner and Vitest.
- Test accounts: temporary administrator, guest, second guest and receptionist, with a unique newly registered account for the connected flow.
- Test room: temporary room with capacity 2, price 15,000.00 KZT per night.
- Stay: 10–12 August 2030; two nights; expected total 30,000.00 KZT.

The initial backend run had 39 passing tests and 44 skipped tests because `TEST_DATABASE_URL` was not configured. Docker Desktop was started, a dedicated test database was created and migrated, and the full suite was then executed against it. The initial frontend test command could not find Vitest; `npm ci --prefix frontend` restored the dependencies and the complete command subsequently passed. These were environment setup issues, not demonstrated booking defects.

## 3. Connected guest journey — executed

Implementation: `backend/tests/test_user_flow.py`, test `test_guest_journey_registration_to_cancellation`.

| ID | Action | Expected result | Observed result |
| --- | --- | --- | --- |
| UF-01 | Register a new guest | HTTP 201; guest role; no password hash in response | Passed |
| UF-02 | Register the same email again | HTTP 409; duplicate rejected | Passed |
| UF-03 | Log in and retrieve the current profile | HTTP 200; profile email matches registered account | Passed |
| UF-04 | Guest attempts to change room price/capacity | HTTP 403 | Passed |
| UF-05 | Administrator updates the same room | HTTP 200 | Passed |
| UF-06 | Search for the selected room and two-night stay | HTTP 200; total amount 30,000.00 KZT | Passed |
| UF-07 | Create a booking without authentication | HTTP 401 | Passed |
| UF-08 | Authenticated guest creates the booking | HTTP 201; pending; server-calculated total 30,000.00 | Passed |
| UF-09 | A second guest retrieves the booking | HTTP 404; foreign booking hidden | Passed |
| UF-10 | A second guest books the same room and dates | HTTP 409; overlapping reservation rejected | Passed |
| UF-11 | Repeat availability search while booking is pending | No available matching room | Passed |
| UF-12 | Submit a simulated failed card payment | HTTP 200; booking remains pending | Passed |
| UF-13 | Submit a simulated successful card payment with a new key | HTTP 200; booking becomes confirmed | Passed |
| UF-14 | Replay the successful payment with the same key | HTTP 200; identical response; payment history still has two attempts | Passed |
| UF-15 | Open the guest's booking list | One booking; confirmed status | Passed |
| UF-16 | Administrator lists bookings | Created booking visible to administrator | Passed |
| UF-17 | Guest cancels the confirmed booking | HTTP 200; cancelled status | Passed |
| UF-18 | Search the cancelled dates again | Room available again | Passed |
| UF-19 | Check payment history after cancellation | Both attempts retained | Passed |
| UF-20 | Log out, then try to refresh the same session | HTTP 204 logout; HTTP 401 refresh | Passed |

These rows are checkpoints within one automated test, not twenty independent pytest cases. The newly registered account uses an actual login token; staff accounts are supplied by the shared integration fixture. Fixture cleanup removes the temporary bookings, payments, room, refresh tokens and users, including the newly registered guest. The database itself is retained for repeat execution.

## 4. Additional executed regression checks

The complete backend suite also covers registration validation, account administration, duplicate room numbers, role-based access, booking dates, adjacent stays, concurrent reservations, payment/cancellation races, refresh-token handling, profile persistence and password recovery. Existing tests were reused; they were not all authored during this task.

The frontend tests verify report calculations and CSV serialization, translations, API helpers, room search, room details and UI helper behavior. In particular, report tests check checkout-day exclusion, leap-date handling, clipping a stay to the reporting period, separate currency totals, pending/cancelled treatment, zero-inventory occupancy, and CSV quoting/formula protection. These are calculation and helper tests rather than rendered administrator-screen tests.

## 5. Execution results

| Check | Final result |
| --- | --- |
| Backend regression suite, including the new flow | 84 passed; 0 failed; 0 skipped |
| Frontend Node.js tests | 6 passed |
| Frontend Vitest tests | 20 passed across 4 files |
| Frontend production build | Passed |

The backend emitted one Starlette deprecation warning concerning HTTPX TestClient support. Vitest emitted Node.js warnings about localStorage availability. The runs completed successfully; these warnings do not establish that browser storage behavior has been tested.

## 6. Browser acceptance procedure — not executed

Run these steps on a locally deployed application with disposable data. Record actual results and screenshots before changing their status to Passed.

| ID | Browser steps | Expected outcome | Status |
| --- | --- | --- | --- |
| UI-01 | Open the home page; review room cards; change language and currency | Catalog loads; selected language and display currency update consistently | Not executed |
| UI-02 | Open registration; submit invalid values; then register valid details | Clear validation; successful registration; appropriate next screen | Not executed |
| UI-03 | Log in; select dates and capacity; open a room and confirm booking | Dates and price remain consistent from search to confirmation | Not executed |
| UI-04 | Simulate failed payment, then successful payment; open trips | Failure is explained; retry confirms the booking; displayed status updates | Not executed |
| UI-05 | Reload the tab, then log out and revisit account controls | Profile restores while token is valid; logout clears authenticated UI | Not executed |
| UI-06 | Log in as administrator; open room management; create a uniquely numbered room | Room is saved and visible in the catalog; duplicate number produces feedback | Not executed |
| UI-07 | Open administrator occupancy calendar; select a period containing a booking; open its details | Correct occupied nights; checkout day free; detail dialog shows dates, status and amount | Not executed |
| UI-08 | Open reports; filter by category and room; compare the summary with the calendar | Both screens use the selected inventory and period consistently | Not executed |
| UI-09 | Download summary and booking CSV files; open them in a spreadsheet application | Readable UTF-8 content; correct filters, totals and full booking values | Not executed |
| UI-10 | Enter an empty, reversed or over-366-night reporting period | Validation prevents invalid report generation | Not executed |
| UI-11 | Repeat key flows at mobile width and using the keyboard | Forms, menus, dialogs and calendar remain usable | Not executed |

## 7. Findings and limitations

No assertion failures were observed in the final automated runs. This conclusion is limited to the executed checks and does not constitute complete UI acceptance or a security audit.

Payments are educational simulations. Cancellation preserves payment history and does not perform a real refund. Pending reservations have no automatic expiry, so they continue to block availability until cancellation or payment. Reports show the proportional value of confirmed accommodation nights rather than cash receipts; different currencies are kept separate. Reporting uses current room inventory and does not reconstruct historical inventory changes.

The new test uses fixed future dates in August 2030. Update them before those dates cease to be valid for booking. Tests should run sequentially as configured: existing integration fixtures temporarily override a global application dependency, so parallel execution would require fixture isolation work.

## 8. Reproduction

From the repository root, with Docker Desktop running and the project's existing `.env` configured:

```powershell
docker compose up -d db
# Create once; reuse this dedicated database on later runs.
docker compose exec -T db createdb -U hotel hotel_flow_20261204
$env:POSTGRES_URL = 'postgresql+asyncpg://hotel:hotel@127.0.0.1:15432/hotel_flow_20261204'
$env:TEST_DATABASE_URL = $env:POSTGRES_URL
.\.venv\Scripts\python.exe -m alembic -c backend/alembic.ini upgrade head
.\.venv\Scripts\python.exe -m pytest backend/tests/test_user_flow.py -v
.\.venv\Scripts\python.exe -m pytest -q
npm ci --prefix frontend
npm --prefix frontend test
npm --prefix frontend run build
Remove-Item Env:POSTGRES_URL, Env:TEST_DATABASE_URL
```

Use a dedicated test database rather than operational hotel data. For browser acceptance, follow the full deployment instructions in `README.md`; the API test setup alone does not start the website.
