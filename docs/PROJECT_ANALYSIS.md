# Qonaq Hotel project analysis

## Aim

Build a multilingual hotel-owned booking system that connects room discovery, reservations, guest accounts, and hotel staff operations through one API and a PostgreSQL database.

## Objectives

1. Let visitors browse rooms and search availability by dates, capacity, room category, and nightly price.
2. Let guests register, sign in, update personal details, manage bookings, save rooms, and review completed stays.
3. Store rooms, guests, bookings, payment attempts, and reviews in PostgreSQL; reject overlapping active reservations.
4. Give receptionists and administrators role-appropriate tools for bookings, room inventory, user access, occupancy, and reports.
5. Provide Russian, English, and Kazakh interface text, with KZT/USD price display and a reference exchange rate.

## Competitor analysis

This is a feature and scope comparison for a class prototype, not a measured ranking or usability study. The products are reviewed as publicly described on their official sites (checked 10 December 2026).

| Competitor | Public offering relevant to this project | Scope difference | Qonaq project focus |
| --- | --- | --- | --- |
| [Booking.com](https://www.booking.com/) | Accommodation discovery, search, and reservations across many properties and destinations. | A global marketplace spans many providers; this coursework implements one hotel’s own inventory. | Search and reserve rooms at one hotel, with staff tools in the same system. |
| [Agoda](https://www.agoda.com/) | Hotel and accommodation search with property listings and booking offers. | Cross-property comparison is broader than a single-hotel administration prototype. | Maintain one room catalogue and connect each booking to the hotel’s own guest and operations records. |
| [Expedia](https://www.expedia.com/) | Lodging search and booking within a broader travel service that also covers other travel products. | Flights and travel packages are outside the project’s hotel operations scope. | Focus on room availability, reservations, guest accounts, reviews, and hotel reports. |

## SWOT

| Strengths | Weaknesses |
| --- | --- |
| PostgreSQL constraints protect booking consistency; guest and staff workflows share an API; the UI includes three languages. | Payment, wallet, and QR flows are simulations. Production password recovery needs SMTP. Some display and traveller preferences remain browser-local. |
| Opportunities | Threats |
| --- | --- |
| Add a real payment provider, managed database backups, reliable email delivery, and server-side guest preferences. | A production deployment needs secure hosting, backups, and careful personal-data handling. Established booking marketplaces have much larger property catalogues. |

## Demo functions and evidence

The project demonstrates room browsing, availability search, account registration and sign-in, booking creation and cancellation, profile and password management, saved rooms, reviews, simulated payment history, multilingual display, currency conversion, and an admin panel.

- [Use-case diagram and editable Mermaid source](diagrams/use-case.png)
- [ER diagram and editable Mermaid source](diagrams/er-diagram.png)
- [Run instructions and repository structure](../README.md)
- [AI tool usage and verification notes](../AI_USAGE.md)
