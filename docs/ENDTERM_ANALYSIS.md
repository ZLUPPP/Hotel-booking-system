# Hotel Booking System: project analysis

## Aim

Build a multilingual hotel-booking system that connects room search, reservations, guest profiles, and staff operations to a PostgreSQL-backed API.

## Objectives

1. Let visitors browse active rooms and search availability by dates, capacity, and room filters.
2. Let guests register, sign in, manage their profiles, view bookings, save rooms, and review completed stays.
3. Prevent overlapping active reservations and retain booking/payment history with idempotent simulated payments.
4. Give staff an admin panel for rooms, users, bookings, occupancy, and reports.
5. Provide Russian, English, and Kazakh interface text and display prices in KZT or USD.

## Competitor analysis

| Competitor | What it does well | Trade-off for this project | How Qonaq differs |
| --- | --- | --- | --- |
| [Booking.com](https://www.booking.com/) | Large accommodation marketplace with room discovery and booking. | A single independent hotel has less control over a marketplace’s guest journey and hotel-specific operations. | Qonaq focuses on one hotel and includes its own staff administration and guest profile. |
| [Agoda](https://www.agoda.com/) | Hotel and accommodation search with booking offers. | Its broad marketplace is designed to compare many properties, more than this single-hotel demo needs. | Qonaq uses a smaller hotel-owned room catalogue and KZT/USD display. |
| [Expedia](https://www.expedia.com/) | Accommodation discovery within a wider travel-booking platform. | The wider travel scope is outside this project’s hotel operations focus. | Qonaq concentrates on hotel availability, reservations, guest reviews, and staff reporting. |

These are scope comparisons for a class prototype, not a measured ranking of commercial services.

## SWOT

| Strengths | Weaknesses |
| --- | --- |
| Search and booking rules are backed by a relational database; the interface has three languages; the admin panel and profile workflows are in the same application. | Payment is simulated; production password reset needs SMTP configuration; some preferences and other-traveller details are still browser-local. |
| Opportunities | Threats |
| Add a real payment provider, deploy with managed backups and email delivery, and move remaining preferences to the API. | A production launch needs secure hosting, reliable database backups, email delivery, and careful handling of personal data; established booking marketplaces have far larger catalogues. |

## Design artifacts

- [Use-case diagram](diagrams/use-case.png): visitor, guest, and staff/admin actors.
- [ER diagram](diagrams/er-diagram.png): primary and foreign keys for the main entities.
- [Deployment architecture](diagrams/architecture.png): React/Nginx, FastAPI, PostgreSQL, migrations, and exchange-rate service.

The runtime architecture is shown in the group report: browser → React/Nginx frontend → FastAPI → PostgreSQL. Alembic migrations prepare the database schema.
