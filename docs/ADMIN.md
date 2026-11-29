# Admin panel (phase 1)

Open **/admin** on the website. The first visit shows a one-time screen to create the **owner** account.

## What's included now

| Area | What it does | Who can use it |
|---|---|---|
| Dashboard | Today's collection, this month's sales vs last month, active members, expiring in 7 days, new this month, member strength (gender, batch), monthly sales chart, latest payments, who on the team signed in today | Everyone (money figures: owner; today's collection: owner + staff) |
| Members | Search by name / mobile / member ID, filter Active / Expiring / Expired / No plan | Everyone |
| New member | Digital admission form: details, health, plan + payment, day-one measurements, the 15 terms, consent, signature on the tablet, photo from the tablet camera. Creates member ID `SFC-0001`, sends welcome email + WhatsApp with the card link | Owner, staff |
| Member page | Membership card (share on WhatsApp / copy link / open), plans, payments with receipts, measurements history, messages, renew / add plan (gym or PT), record payment, add measurements (sends a WhatsApp report), edit details, cancel a payment (owner) | Everyone (payments: owner + staff) |
| Membership card | `/card/…` page with photo, plan, validity and QR (for front-desk check-in in the next phase). Not indexed by Google | Member (private link) |
| Receipts | Payment Receipt / Tax Invoice (18%, CGST + SGST) / Bill of Supply depending on the GST setting. Own number series per financial year, e.g. `SFC/INV/26-27/0001`. Printable / save as PDF | Member (private link) |
| Payments | Date and mode filters, totals by mode, GST total, CSV export for the accountant | Owner, staff (export: owner) |
| Messages | Outbox of every email / WhatsApp. One-tap "Send on WhatsApp", mark sent, retry email | Owner, staff |
| Staff & trainers | Create logins (temporary password shown once, must be changed at first sign-in), change role, disable, reset password, see last sign-in | Owner |
| Plans & prices | Edit / add gym and PT plans | Owner |
| Settings | Business details, GST mode + GSTIN, UPI / bank / QR for reminders, message on/off switches, reminder days | Owner |
| Activity log | Every sign-in (and failed attempt) with device, and every change (who, what, when) | Owner |
| Renewal reminders | Daily job at 8:00 AM IST (`/api/cron/reminders`) using the reminder days from Settings | Automatic |
| Personal training | New member form has an optional PT section (plan, trainer, payment). Every member page has a Personal training box: add PT any time, change trainer, stop (with reason, payments kept), delete if added by mistake (owner, only without payment) | Owner, staff (trainers can view) |
| Old register → digital | New member → "Moving a member from the old register?": upload front/back photos of the paper form. With `GEMINI_API_KEY` the details are read and filled automatically; otherwise the photos show beside the form. Tablet signature is optional (they signed on paper), welcome message only if ticked, photos saved on the member page | Owner, staff |
| WhatsApp connection | Admin → WhatsApp: step-by-step list of what Meta needs, boxes for Phone number ID, Business Account ID, access token, app secret, template names, on/off switches, Test connection, webhook URL + verify token, latest incoming messages. When connected, messages are sent automatically (within Meta's 24-hour rule); others stay for one-tap sending | Owner |

Security: passwords are hashed (scrypt), sessions are server-side and expire after 14 days, 5 wrong passwords lock the email for 15 minutes, every action re-checks the role on the server, `/admin`, `/card` and `/receipt` are blocked for search engines.

## Running locally

```
npm run dev
```

Without `DATABASE_URL` the app uses **PGlite**, a real Postgres stored in `./.data` (ignored by git). Delete the `.data` folder to start again from the owner setup screen.

### Demo data (local only)

```
npm run seed:demo            # adds 6 staff/trainers, 30 members, plans, payments, body checks, messages, sign-ins
npm run seed:demo -- --clear # removes all of it again
```

Stop `npm run dev` before running it (the local database allows one program at a time), and create the owner account first. Demo staff logins are written to `.data/demo-logins.txt`. Demo members are tagged `[demo]`, use `example.com` emails and fake `00000…` numbers so no WhatsApp or email can reach a real person. The script refuses to run when `DATABASE_URL` is set, so it can't touch the live database.

## Going live on Vercel (all free tiers)

1. Vercel → your project → **Storage → Create database → Neon (Postgres)**. It adds `DATABASE_URL` automatically. Tables are created on first use.
2. **Email:** create a free Brevo account, verify the sender address, then add `BREVO_API_KEY` and `BREVO_SENDER_EMAIL`.
3. **Reminders:** add `CRON_SECRET` (any long random text). `vercel.json` already schedules the job.
4. Add `NEXT_PUBLIC_SITE_URL` with the real domain.
5. Redeploy, open `/admin`, create the owner account.

See `.env.example` for every setting.

## Coming in the next phases

WhatsApp Cloud API (automatic sending, bot menu, inbox, enquiries from WhatsApp), front-desk QR attendance (members, staff, trainers), trainer panel with the PT sheet and absence rules, trainer performance, offers broadcast, import of old forms (Excel + photo scan), member mobile login.
