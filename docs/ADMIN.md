# Admin panel

Open **/admin** on the website. The first visit shows a one-time screen to create the **owner** account.

## What's included now

| Area | What it does | Who can use it |
|---|---|---|
| Dashboard | Today's collection, this month's sales vs last month, active members, expiring in 7 days, new this month, member strength (gender, batch), monthly sales chart, latest payments, who on the team signed in today | Everyone (money figures: owner; today's collection: owner + staff) |
| Members | Search by name / mobile / member ID, filter Active / Expiring / Expired / No plan | Everyone |
| New member | Digital admission form: details, health, plan + payment, day-one measurements, the 15 terms, consent, signature on the tablet, photo from the tablet camera. Creates member ID `SFC-0001`, sends welcome email + WhatsApp with the card link | Owner, staff |
| Member page | Membership card (share on WhatsApp / copy link / open), plans, payments with receipts, measurements history, messages, renew / add plan (gym or PT), record payment, add measurements (sends a WhatsApp report), edit details, cancel a payment (owner) | Everyone (payments: owner + staff) |
| Membership card | `/card/…` page with photo, plan, validity and QR for check-in, plus visits this month, personal training, receipts, and UPI / bank / QR details when the plan is about to end. Not indexed by Google | Member (private link) |
| Receipts | Payment Receipt / Tax Invoice (18%, CGST + SGST) / Bill of Supply depending on the GST setting. Own number series per financial year, e.g. `SFC/INV/26-27/0001`. Printable / save as PDF | Member (private link) |
| Payments | Date and mode filters, totals by mode, GST total, CSV export for the accountant | Owner, staff (export: owner) |
| Messages | Outbox of every email / WhatsApp. One-tap "Send on WhatsApp", mark sent, retry email | Owner, staff |
| Part payment and special price | When a plan is sold the price can be changed for that member (with a reason, and "use this price every time" for renewals), the dates can be changed, and "Other" allows a plan typed by hand. Receiving less than the price asks for the date of the balance. Balances show on the dashboard, member page, member's card, receipt and **Payments → Balance to collect** with days left or late. Automatic reminders 1 day before, on the day, 3 and 7 days after | Owner, staff |
| Add payment | Payments → Add payment: choose the member, then a new period (from, to, price, received, balance date), the pending balance in full or part, or something else such as a locker fee | Owner, staff |
| Workout plan | Tab on the member page. Basic / intermediate / advanced, weekly or 4 weeks, muscles and exercises for each day, saved templates, history. Shown on the member's card (today's workout) and sent on WhatsApp | Everyone |
| Staff & trainers | One page per person: role, job title, responsibilities, benefits, working hours, joining date, contact, ID, own fields. Salary history, salary date, month-by-month paid / left, advance, bonus, performance reward, days present. Role "Helper" is for people without an admin login (cleaner, security). Logins: temporary password shown once, disable, reset | Owner |
| Inventory & expenses | Electricity, water, internet, cleaning, service, equipment and your own types, with bill photo and own fields. Income, spent and what is left for each month, last 12 months, bills not entered yet, CSV. Salaries are counted from Staff & trainers | Owner |
| Plans & prices | Edit / add gym and PT plans | Owner |
| Settings | Auto messages on/off (one switch for email and WhatsApp), Gmail connection, business details, GST mode + GSTIN, UPI / bank / QR for reminders, which messages are sent, reminder days | Owner |
| Activity log | Every sign-in (and failed attempt) with device, and every change (who, what, when) | Owner |
| Renewal reminders | Daily job at 8:00 AM IST (`/api/cron/reminders`) using the reminder days from Settings | Automatic |
| Personal training | New member form has an optional PT section (plan, trainer, payment). Every member page has a Personal training box: add PT any time, change trainer, stop (with reason, payments kept), delete if added by mistake (owner, only without payment) | Owner, staff (trainers can view) |
| Old register → digital | New member → "Moving a member from the old register?": upload front/back photos of the paper form. With `GROQ_API_KEY` (free, console.groq.com/keys) the details are read and filled automatically; otherwise the photos show beside the form. Tablet signature is optional (they signed on paper), welcome message only if ticked, photos saved on the member page | Owner, staff |
| Attendance | Scan a member's card QR with the tablet camera, or type the Member ID / mobile number. Shows the plan (red when expired). A second scan after 20 minutes marks them as left. Staff and trainers: Mark arrived / left. Past days, and active members not seen for 7+ days | Owner, staff |
| Check-in QR screen | Attendance → Show check-in QR screen. Keep it open on a tablet; members, staff and trainers scan it with their own phone. The code changes every minute, so a photo of it can't be used from home. First time on a phone a member types Member ID + mobile number; staff are recognised by their admin sign-in. Members without an active plan are sent to the front desk | Owner, staff |
| Personal training sheets | One sheet per PT: each day has trainer came / absent, member came / absent, start and end time, workout, next workout, notes. **Trainer absent adds one day to the end date; member absent does not.** Correcting a day corrects the end date | Trainer (own clients), owner (all; can clear a day), staff (view) |
| Diet plan | Written on the member page, kept with history, sent on WhatsApp | Everyone |
| Enquiries | Website, walk-in, phone, Instagram and WhatsApp enquiries with status and next follow-up. WhatsApp ones are added by the chatbot. "Make member" opens the form with name and number filled in, and the enquiry becomes Joined | Owner, staff |
| WhatsApp inbox | Conversations with the gym number, including the chatbot's answers. Reply within Meta's 24-hour window; otherwise "Open in WhatsApp" | Owner, staff |
| Chatbot | Greeting and up to 10 menu items (text, live price list, the member's own plan and card, ask for a call). "Try it" box shows the answers without sending anything. Stays quiet after a staff reply | Owner |
| Offers | Write an offer, choose the group and channel, then Send now. Goes only to members who agreed to offers; replying STOP turns offers off | Owner |
| Reports | Month by month: sales by plan / mode / staff, renewals, visits, busy hours, trainer performance, team attendance, balance to collect. CSV: members, dues, attendance | Owner |
| WhatsApp connection | Admin → WhatsApp: step-by-step list of what Meta needs, boxes for Phone number ID, Business Account ID, access token, app secret, template names, messages sent / waiting / failed, the auto-message switch, Test connection, webhook URL + verify token, latest incoming messages. When connected, messages use the approved template saved for that kind of message (the exact texts are on the page), or plain text within Meta's 24-hour rule; others stay for one-tap sending | Owner |

Security: passwords are hashed (scrypt), sessions are server-side and expire after 14 days, 5 wrong passwords lock the email for 15 minutes, every action re-checks the role on the server, `/admin`, `/card` and `/receipt` are blocked for search engines.

## Running locally

```
npm run dev
```

Without `DATABASE_URL` the app uses **PGlite**, a real Postgres stored in `./.data` (ignored by git). Delete the `.data` folder to start again from the owner setup screen.

### Demo data (local only)

```
npm run seed:demo            # adds 6 staff/trainers, 30 members, plans, payments, body checks, messages, sign-ins, attendance, PT sheets, enquiries, workout plans, salaries, expenses
npm run seed:demo -- --clear # removes all of it again
```

Stop `npm run dev` before running it (the local database allows one program at a time), and create the owner account first. Demo staff logins are written to `.data/demo-logins.txt`. Demo members are tagged `[demo]`, use `example.com` emails and fake `00000…` numbers so no WhatsApp or email can reach a real person. The script refuses to run when `DATABASE_URL` is set, so it can't touch the live database.

## Going live on Vercel (all free tiers)

1. Vercel → your project → **Storage → Create database → Neon (Postgres)**. It adds `DATABASE_URL` automatically. Tables are created on first use.
2. **Email:** all email goes out from the gym's own Gmail (`strongfitnessclubdindigul@gmail.com`), and the website's enquiry form arrives in the same inbox.
   1. Sign in to that Gmail, open myaccount.google.com/security and turn on 2-Step Verification.
   2. Open myaccount.google.com/apppasswords, type a name ("Gym website") and create a password (16 letters).
   3. Add it in Vercel → Settings → Environment Variables as `GMAIL_APP_PASSWORD`, or save it in Admin → Settings. The Vercel way also works before the database is connected.
   4. Admin → Settings → "Send me a test email".

   A free Gmail account sends to about 500 people a day. Changing the Google password cancels the app password: create a new one.
3. **Reminders:** add `CRON_SECRET` (any long random text). `vercel.json` already schedules the job.
4. Add `NEXT_PUBLIC_SITE_URL` with the real domain.
5. Redeploy, open `/admin`, create the owner account.

See `.env.example` for every setting.

## Not built yet

Member sign-in on their phone with a one-time code (needs WhatsApp or email connected first), and taking the website's prices from Plans & prices (today they are in `src/data/gym.ts`; change both).
