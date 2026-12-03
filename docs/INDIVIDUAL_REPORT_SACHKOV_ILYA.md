# Individual Project Report — Hotel Booking System

**Name:** Sachkov Ilya  
**Student ID:** 24B032008  
**Project:** Hotel Booking System / Qonaq Hotel  
**Primary responsibility:** Architecture & Security  
**Reporting date:** 4 December 2026

## 1. Project overview

Our team developed a hotel booking application that connects the guest reservation process with hotel administration. A guest can browse rooms, select dates and capacity, create an account, log in, reserve an available room, make a simulated payment and manage bookings. Hotel staff can view reservations, while administrators can manage rooms and users and inspect occupancy and reports.

The application combines a React frontend with a FastAPI backend and PostgreSQL storage. It also includes profile management, password recovery, reviews, multilingual text and currency display. These features were delivered collectively. My individual work concentrated on the architectural foundation, security contracts, the main guest interface, room administration, and the administrator calendar and reporting tools.

This report uses the supplied responsibility table, repository source files and Git history as evidence. The table describes assigned work; commits identify recorded implementation contributions. They do not establish how many hours each person spent or prove authorship of every later modification. The first-person account below should be reviewed by me before academic submission, especially any description of planning discussions that is not recorded in the repository.

## 2. Team work and division of responsibilities

The project was divided into cooperating areas rather than developed as unrelated screens. The architecture and security work supplied the shared database structure, configuration, authentication helpers and development contract. Authentication and user management provided registration, login and account operations. Room management supplied catalog and availability endpoints. Booking and payment work implemented reservation status transitions and transaction handling. Frontend work joined these services into guest and administrator workflows.

The shared contract is recorded in `docs/TEAM_GUIDE.md`. It defines the database entities, API responsibilities, role rules, date semantics, monetary representation and integration expectations. It also documents the original Person 1–4 module allocation. That allocation describes responsibilities and should not be treated as a complete authorship record for the final code.

Other team members contributed authentication extensions, payment interfaces, reviews, profile features, localization and additional tests. I used these integrated features when validating the complete journey; I do not claim their implementation as my individual work.

## 3. My work during the planning stage

My assigned planning task was to establish the project structure, divide responsibilities, identify the main domain entities and pass an implementation contract to the developers. The repository evidence for this foundation is my initial commit, `feff285`, recorded under `ZLUP <i.am.sachkov@gmail.com>` on 5 November 2026. It introduced the backend core, shared models, security middleware, migrations, initial tests, Compose database setup and team guide.

The main domain concepts were accounts, rooms, bookings and payments. In the implementation they are SQLAlchemy Core table definitions rather than ORM classes. `Guests` represents accounts of every supported role, including employees. `Rooms` stores inventory, capacity and nightly prices. `Bookings` connects a guest to a room and a date interval. `Payments` records payment attempts and their outcomes.

I established the expected interaction between these entities: a guest chooses a room, the server calculates the reservation price, an unpaid booking blocks the selected dates, and a successful simulated payment confirms that booking. Cancellation releases availability while retaining historical records. This common model allowed the team to implement separate modules against consistent assumptions.

## 4. Architecture and security contribution

The foundation uses asynchronous FastAPI handlers, a shared `databases` connection pool and PostgreSQL. SQLAlchemy Core defines tables and queries; the project does not rely on SQLAlchemy ORM sessions. Configuration, database connectivity, common error handling and request logging are separated into shared modules so that feature handlers use the same infrastructure.

I contributed the initial JWT and password-hashing helpers and role-based authorization foundation. The roles are guest, receptionist and administrator. A guest must be restricted to their own reservations and payments; room and user administration require administrator privileges. Account activity and role are checked against database records rather than accepted from a client request. Public registration must create a guest account and must not allow a user to select administrator privileges.

The initial data design also establishes important consistency rules. Dates use a half-open interval, `[check_in, check_out)`, so a guest can check in on the day another guest leaves. Pending and confirmed bookings occupy a room, whereas cancelled bookings do not. A PostgreSQL exclusion constraint supplies a final safeguard against overlapping reservations. Monetary values in backend storage and booking calculations use Decimal/Numeric representation, and the booking amount is calculated by the server rather than trusted from the browser.

Payment idempotency was included in the shared design: repeating an operation with the same key should return the original result instead of creating another payment attempt. The later booking and payment handlers implement these shared rules with transactional operations and access checks. My contribution was the foundation and integration contract; the final feature handlers include work by other team members.

These controls address common application risks, but the project has not undergone a comprehensive independent security audit. Real payment processing, fraud protection and production operational security are outside the demonstrated implementation.

## 5. Main page and guest booking interface

The supplied task table lists my frontend responsibility as “registration (room) / main page.” The wording is ambiguous. The repository supports a substantial contribution to the main page and room reservation interface, rather than a claim that I independently implemented the entire account registration backend.

My `b0f1f6f` commit, “frontend progress,” dated 13 November 2026, introduced or substantially changed the home page, room cards, booking calendar, room filters, stay-price presentation, dashboard, shared UI elements, API integration and styling. It also added room imagery and supporting booking data such as guest count.

The purpose of this work was to turn the database and API functionality into a coherent guest journey. The interface needed to preserve the selected room, dates and guest count, explain the stay price and allow the guest to continue toward a reservation. Supporting backend changes in the same commit aligned availability responses and booking details with those interface needs.

Later commits by teammates extended or modified these components. My report therefore identifies my recorded contribution without attributing every current line of the guest interface to me.

## 6. Administrator menu and room creation

My `2075d7d` commit, “admin menu + rooms creation,” dated 19 November 2026, added the administrator interface components `Admin.jsx`, `AdminRoomForm.jsx` and `AdminUsers.jsx`, together with administrator styling and supporting selection controls. It also improved the administrator creation command and added tests for that command.

This stage connected administrator tasks to the application interface. Room creation requires a room number, type, capacity, nightly price and currency. These values become part of searchable inventory and must be validated by the backend. The administration interface also provides user-management controls, while the API remains responsible for enforcing administrator access.

Creating the first administrator through a local command avoids a public route that grants elevated privileges. The current command can create an administrator or promote an existing account. The final application also prevents disabling or demoting the last active administrator through the API. These behaviors support recoverable administration without making public registration a privilege-escalation path.

## 7. Administrator calendar, dashboard and reports

My `9e78b18` commit, “admin calendar and report,” dated 26 November 2026, added `AdminOperations.jsx`, `adminReports.js`, report tests, administrator operation styles and related documentation. This work corresponds directly to the calendar, report and dashboard stage in my responsibility list.

The occupancy calendar presents rooms against dates and identifies pending and confirmed bookings. The selected period has an exclusive end date and a maximum length of 366 nights. Administrators can filter by room category and room number and inspect booking details. The screen loads paginated room and booking records through the existing authorized APIs.

The reporting view calculates occupied room-nights, inventory, occupancy percentage and the value of confirmed accommodation nights. A stay that crosses the reporting boundary contributes only the nights inside the selected period. Pending bookings contribute to occupancy but not to confirmed accommodation value. Cancelled bookings remain available in the booking export but do not occupy inventory. Currency totals remain separate.

For example, a confirmed four-night reservation worth 40,000 KZT contributes 20,000 KZT when only two of its nights fall inside the reporting period. This is accommodation value allocated by stay dates, not a report of received cash. That distinction is necessary when interpreting the dashboard.

I also added CSV generation with UTF-8 BOM, semicolon delimiters, quoting and protection against spreadsheet formula interpretation. Existing automated report tests verify calculation boundaries and CSV formatting. The browser download action itself still requires browser acceptance testing.

## 8. User flow testing activity

The final assigned stage was user flow testing. For this submission, the testing work was carried out with AI-assisted tooling against the local project. A new connected API integration test was added in `backend/tests/test_user_flow.py`. It complements the existing team's tests by following one newly registered guest from registration through login, room search, reservation, failed and successful simulated payments, payment replay, booking history, cancellation and logout.

The journey includes negative checks: unauthenticated booking is rejected, a guest cannot edit room inventory, another guest cannot read the reservation, and overlapping bookings are rejected. It checks the expected 30,000.00 KZT total for two nights at 15,000.00 KZT, verifies pending-to-confirmed-to-cancelled transitions, and checks that cancellation restores availability while preserving payment history.

The initial environment was incomplete for integration testing. Docker Desktop was started, a separate PostgreSQL database was created and migrations were applied. Frontend dependencies were restored because Vitest was initially unavailable. The resulting full run completed with 84 backend tests passing, 6 Node.js tests passing, 20 Vitest tests passing and a successful frontend production build. Existing test cases retain their original team authorship; this activity added one connected flow test rather than creating the entire suite.

The accompanying `USER_FLOW_TEST_REPORT.md` records the detailed checkpoints, environment, reproduction commands and remaining browser acceptance procedure. No browser interaction test was executed in this activity. Therefore, I can report verified API/database behavior and frontend helper results, but I cannot claim verified visual layout, keyboard navigation, mobile usability or actual CSV download behavior.

## 9. Contribution evidence

| Evidence | Recorded contribution | Relationship to my assigned work |
| --- | --- | --- |
| `feff285` — 5 November 2026 | Initial backend core, models, security helpers, migrations, team guide and initial tests | Planning, architecture and security foundation |
| `b0f1f6f` — 13 November 2026 | Main guest interface, booking calendar/cards, search and price display; supporting API changes | Main page and room reservation frontend |
| `2075d7d` — 19 November 2026 | Administrator screens, room form, user controls and administrator-command tests | Administrator menu and room creation |
| `9e78b18` — 26 November 2026 | Occupancy calendar, reports, CSV helpers and calculation tests | Calendar, reports and dashboard |
| Current uncommitted submission | Connected API user-flow test and two English reports | User flow testing and individual reporting |

The new test and reports have not been committed or pushed as part of this activity. Git attribution is evidence of recorded repository contributions; the supplied task table remains the source for my assigned role.

## 10. Reflection and remaining work

This project illustrates why architectural contracts matter in team development. Shared rules about date intervals, authorization, monetary values and booking states reduce integration mistakes between independently developed features. The user flow test also demonstrates why an isolated endpoint check is insufficient: successful booking requires registration, identity, inventory, availability, state transitions and payment history to work together.

My strongest contribution was connecting these shared rules with usable guest and administrator features. The calendar and reporting work required translating reservation records into operational information while preserving the distinction between occupied nights, confirmed accommodation value and payment attempts.

The next validation step is to execute the supplied browser acceptance procedure and attach screenshots and actual UI outcomes. Further improvements include handling expired unpaid reservations, adding browser automation, testing accessibility and responsive behavior, and defining historical room-inventory rules if more accurate retrospective reporting is needed. Real payment integration would require a separate provider workflow and refund model.
