# Clinic Billing Dashboard

[![Tests](https://github.com/adityavikramsingh07/Enterprise-Billing-Dashboard-for-SaaS-Healthcare-Platform/actions/workflows/tests.yml/badge.svg)](https://github.com/adityavikramsingh07/Enterprise-Billing-Dashboard-for-SaaS-Healthcare-Platform/actions/workflows/tests.yml)

A web app for a small clinic: invoices, payments, appointments, patients, stock and reports in one place.
React and TypeScript in the browser, Express and SQLite on the server.

![The dashboard](docs/dashboard.png)

## Start it

You need [Node.js](https://nodejs.org) 22.13 or newer. There is no database to install and no key to set.

```bash
git clone https://github.com/adityavikramsingh07/Enterprise-Billing-Dashboard-for-SaaS-Healthcare-Platform.git
cd Enterprise-Billing-Dashboard-for-SaaS-Healthcare-Platform
npm install
npm run dev
```

Open <http://localhost:5173>. The first start creates a local database with invented sample data.

## What it can do

| Page | What you can do there |
|---|---|
| Dashboard | See money received, open amounts, today's visits and stock problems |
| Billing | Create invoices with several lines, discount and tax. Record full or part payments. Print, or save the list as CSV |
| Appointments | Book visits. The app refuses to book one doctor twice at the same time |
| Patients, Doctors, Staff, Treatments | Search, add, edit and delete. Each doctor has a profile page with visits and earnings |
| Inventory | Count stock up and down. Items show as low, out of stock or expired |
| Reports | Choose dates and see billing by treatment, doctor and payment type. Save as CSV |
| Notifications | Overdue invoices, stock problems and the visits of today and tomorrow |
| Settings | Clinic details, currency, tax and payment time. Reset the sample data |

![An invoice that is partly paid](docs/invoice.png)

## How it works

```
Browser (React, Material UI, Chart.js)
   │  JSON over /api
Express server  ── checks every field, works out every total
   │  SQL
SQLite file (data/clinic.db)
```

A few decisions that matter in a billing app:

- **Money is stored in whole cents.** `0.1 + 0.2` is not exactly `0.3` in JavaScript, so decimals are only used on screen.
- **The server works out the totals.** The browser shows a preview with the same function (`shared/money.ts`), but a total sent by the browser is ignored.
- **The status is never stored.** "Paid", "partly paid" and "overdue" always come from the payments and the due date, so they cannot become wrong.
- **An invoice with payments cannot be deleted**, and neither can a patient or doctor who has invoices or visits.
- **An invoice and its lines are saved together** in one transaction, or not at all.

## Folders

```
src/            the React app
  pages/        one file per page
  components/   shared parts, such as the list page used by six pages
server/         the Express API, database, sample data and tests
shared/         types and money maths used by both sides
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the server and the app, with live reload |
| `npm run build` then `npm start` | Run the finished app on <http://localhost:3001> |
| `npm test` | Run the 16 tests |
| `npm run check` | Lint, build and test, the same as on GitHub |

You can set `PORT`, `HOST` and `DATABASE_FILE` as environment variables.

## Main API addresses

| Method and address | Use |
|---|---|
| `GET /api/invoices`, `POST /api/invoices` | List and create invoices |
| `POST /api/invoices/:id/payments` | Record a payment |
| `GET /api/reports?from=2026-01-01&to=2026-03-31` | Figures for some dates |
| `GET, POST, PUT, DELETE /api/patients` | The same pattern works for `doctors`, `staff`, `treatments`, `inventory` and `appointments` |

## Limits

- This is a demo project. **There is no login**, so the server only answers on your own computer. Do not enter real patient data.
- It is made for one clinic. Changing the currency changes the sign, not the amounts.
- SQLite is built into Node.js, which still prints an "experimental" warning for it.

## Author

Aditya Singh · [GitHub](https://github.com/adityavikramsingh07) · adityavsingh95@gmail.com
