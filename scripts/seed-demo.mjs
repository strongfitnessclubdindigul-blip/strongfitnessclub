/**
 * Demo data for the local admin panel (PGlite in ./.data/pglite).
 *
 *   npm run seed:demo            add demo staff, trainers, members, payments, measurements, messages
 *   npm run seed:demo -- --clear remove everything this script added
 *
 * Stop `npm run dev` first (PGlite allows one process at a time).
 * Demo rows are tagged: members.notes = "[demo]", staff emails end with "@demo.local",
 * member emails use example.com, phone numbers start with 00000 (not valid, so no WhatsApp
 * button appears) and WhatsApp consent is off, so nothing can reach a real person.
 * Never run this against the live (Neon) database.
 */
import { PGlite } from "@electric-sql/pglite";
import { randomBytes, scryptSync } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { addExtras, clearExtras } from "./seed-demo-extras.mjs";

if (process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.VERCEL) {
  console.error("DATABASE_URL is set: refusing to add demo data to a live database.");
  process.exit(1);
}
const dir = process.env.PGLITE_DIR ?? "./.data/pglite";
mkdirSync(dir, { recursive: true });
const db = new PGlite(dir);
const q = (sql, params = []) => db.query(sql, params);
const one = async (sql, params) => (await q(sql, params)).rows[0];

/* ───────────── clear ───────────── */
async function clear() {
  await clearExtras(q);
  const ids = (await q(`SELECT id FROM members WHERE notes = '[demo]'`)).rows.map((r) => r.id);
  if (ids.length) {
    for (const t of ["payments", "memberships", "measurements", "messages"]) await q(`DELETE FROM ${t} WHERE member_id = ANY($1)`, [ids]);
    await q(`DELETE FROM members WHERE id = ANY($1)`, [ids]);
  }
  const uids = (await q(`SELECT id FROM users WHERE email LIKE '%@demo.local'`)).rows.map((r) => r.id);
  if (uids.length) {
    await q(`DELETE FROM sessions WHERE user_id = ANY($1)`, [uids]);
    await q(`DELETE FROM login_logs WHERE user_id = ANY($1)`, [uids]);
    await q(`DELETE FROM users WHERE id = ANY($1)`, [uids]);
  }
  await q(`DELETE FROM audit_log WHERE detail->>'demo' = 'true'`);
  console.log(`Removed ${ids.length} demo members and ${uids.length} demo staff.`);
}

if (process.argv.includes("--clear")) {
  await clear();
  await db.close();
  process.exit(0);
}

/* ───────────── helpers ───────────── */
const tables = await one(`SELECT to_regclass('public.members') AS t`);
if (!tables.t) {
  console.error("Tables don't exist yet. Run `npm run dev`, open /admin once, then stop the server and run this again.");
  process.exit(1);
}
const owner = await one(`SELECT id FROM users WHERE role = 'owner' ORDER BY id LIMIT 1`);
if (!owner) {
  console.error("Create the owner account at /admin first, then run this again.");
  process.exit(1);
}
const existing = await one(`SELECT count(*)::int AS n FROM members WHERE notes = '[demo]'`);
if (existing.n > 0) {
  console.log("Demo members are already loaded. Run with --clear first to reload them.");
  await addExtras(q); // fills in attendance, PT sheets and enquiries if they are missing
  await db.close();
  process.exit(0);
}

let seed = 20261128;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));

const DAY = 86400000;
const istIso = (d) => new Date(d.getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
const today = istIso(new Date());
const addDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const endFor = (start, months) => {
  const d = new Date(`${start}T12:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() < day) d.setUTCDate(0);
  return addDays(d.toISOString().slice(0, 10), -1);
};
/** A timestamp on a given IST date at hh:mm. */
const at = (iso, h, m) => new Date(`${iso}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+05:30`);
const fy = (iso) => {
  const [y, mo] = iso.split("-").map(Number);
  const s = (mo >= 4 ? y : y - 1) % 100;
  return `${String(s).padStart(2, "0")}-${String((s + 1) % 100).padStart(2, "0")}`;
};
const hash = (pw) => {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${scryptSync(pw, salt, 64).toString("hex")}`;
};
async function next(key) {
  const r = await one(`INSERT INTO counters (key, value) VALUES ($1, 1) ON CONFLICT (key) DO UPDATE SET value = counters.value + 1 RETURNING value`, [key]);
  return r.value;
}
const audit = (userId, action, entity, entityId, whenDate) =>
  q(`INSERT INTO audit_log (user_id, action, entity, entity_id, detail, at) VALUES ($1,$2,$3,$4,$5,$6)`, [userId, action, entity, String(entityId), JSON.stringify({ demo: true }), whenDate]);

/* ───────────── staff & trainers ───────────── */
const DEMO_PASSWORD = "Demo@2026";
const team = [
  { name: "Karthik R", role: "staff", email: "karthik@demo.local", phone: "0000000101" },
  { name: "Divya S", role: "staff", email: "divya@demo.local", phone: "0000000102" },
  { name: "Arun Kumar", role: "trainer", email: "arun@demo.local", phone: "0000000103" },
  { name: "Priya M", role: "trainer", email: "priya@demo.local", phone: "0000000104" },
  { name: "Vignesh P", role: "trainer", email: "vignesh@demo.local", phone: "0000000105" },
  { name: "Saravanan T", role: "trainer", email: "saravanan@demo.local", phone: "0000000106" },
];
const pwHash = hash(DEMO_PASSWORD);
const staffIds = [];
for (const [i, t] of team.entries()) {
  const lastLogin = i < 4 ? at(today, 5 + (i % 3), 20 + i * 7) : at(addDays(today, -int(1, 4)), 17, 10);
  const u = await one(
    `INSERT INTO users (name, email, phone, role, password_hash, must_change_password, active, created_at, last_login_at)
     VALUES ($1,$2,$3,$4,$5,false,true,$6,$7) RETURNING id`,
    [t.name, t.email, t.phone, t.role, pwHash, at(addDays(today, -170), 10, 0), lastLogin],
  );
  staffIds.push({ ...t, id: u.id });
  // two weeks of sign-ins
  for (let d = 14; d >= 0; d--) {
    if (d === 0 && i >= 4) continue;
    if (rnd() < 0.15 && d > 0) continue;
    const day = addDays(today, -d);
    const when = d === 0 ? lastLogin : at(day, t.role === "trainer" ? 5 : 9, int(5, 55));
    await q(`INSERT INTO login_logs (user_id, email, success, ip, user_agent, at) VALUES ($1,$2,true,'192.168.1.20',$3,$4)`, [
      u.id,
      t.email,
      t.role === "trainer" ? "Mozilla/5.0 (Linux; Android 13; SM-X200) Tablet" : "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      when,
    ]);
  }
  await audit(owner.id, "create", "user", u.id, at(addDays(today, -170), 10, 0));
}
await q(`INSERT INTO login_logs (user_id, email, success, ip, user_agent, at) VALUES (NULL,'unknown@demo.local',false,'192.168.1.33','Mozilla/5.0 (Android 14; Mobile)',$1)`, [at(addDays(today, -3), 22, 14)]);
const staffOnly = staffIds.filter((s) => s.role === "staff");
const trainers = staffIds.filter((s) => s.role === "trainer");

/* ───────────── members ───────────── */
const plans = (await q(`SELECT id, name, kind, months, price FROM plans ORDER BY sort`)).rows;
const gymPlans = plans.filter((p) => p.kind === "membership");
const pt = plans.find((p) => p.kind === "pt");

const men = ["Ravi Kumar", "Suresh Babu", "Manikandan", "Prakash R", "Dinesh Kumar", "Senthil Murugan", "Gokul", "Hari Prasad", "Balaji S", "Naveen Raj", "Ajith Kumar", "Mohammed Irfan", "Joseph Raj", "Vijay Anand", "Karthikeyan", "Lokesh", "Sathish", "Ramesh Pandian"];
const women = ["Kavya", "Meena Lakshmi", "Anitha", "Sangeetha", "Deepa R", "Nandhini", "Revathi", "Fathima", "Priyanka", "Shalini", "Gayathri", "Janani"];
const streets = ["Anna Nagar", "R.M Colony", "Nagal Nagar", "Begambur", "Thadikombu Road", "Palani Road", "Spencer Compound", "Govindapuram", "Vadamadurai Road"];
const healths = [null, null, null, "Mild knee pain", "High BP, on medication", "Thyroid (hypo)", "PCOD", "Lower back pain", "Asthma, carries inhaler", "Diabetic (type 2)", null, null];
const batches = ["Morning (5:30 AM – 12:00 PM)", "Evening (12:00 PM – 9:00 PM)"];

const people = [
  ...men.map((n) => ({ name: n, gender: "male" })),
  ...women.map((n) => ({ name: n, gender: "female" })),
].sort(() => rnd() - 0.5);

let membersAdded = 0;
let paymentsAdded = 0;
const modes = ["cash", "cash", "upi", "upi", "upi", "card", "bank"];

for (const [i, p] of people.entries()) {
  const code = `SFC-${String(await next("member")).padStart(4, "0")}`;
  const joinedDaysAgo = int(3, 175);
  const joined = addDays(today, -joinedDaysAgo);
  const year = 1975 + int(0, 32);
  const dob = `${year}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`;
  const slug = p.name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "");
  const takenBy = pick(staffOnly);
  const m = await one(
    `INSERT INTO members (code, name, gender, dob, phone, email, address, emergency_name, emergency_phone, blood_group, health_notes, batch,
       terms_accepted_at, consent_whatsapp, consent_offers, card_token, notes, created_by, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,false,$14,$15,'[demo]',$16,$13) RETURNING id, card_token`,
    [
      code,
      p.name,
      p.gender,
      dob,
      `00000${String(10000 + i).slice(-5)}`,
      rnd() < 0.8 ? `${slug}@example.com` : null,
      `${int(1, 120)}, ${pick(streets)}, Dindigul`,
      pick(["Father", "Mother", "Spouse", "Brother", "Sister"]),
      `00001${String(10000 + i).slice(-5)}`,
      pick(["A+", "B+", "O+", "O+", "AB+", "B-", "O-"]),
      pick(healths),
      pick(batches),
      at(joined, int(6, 19), int(0, 59)),
      rnd() < 0.5,
      randomBytes(18).toString("base64url"),
      takenBy.id,
    ],
  );
  membersAdded++;
  await audit(takenBy.id, "create", "member", m.id, at(joined, 10, 0));

  // Membership history: chain plans from join date; decide how the latest one ends
  const scenario = i % 10; // 0-5 active, 6-7 expiring soon, 8-9 expired recently
  let start = joined;
  const chain = [];
  while (true) {
    const plan = pick(gymPlans.slice(0, scenario >= 6 ? 2 : 4));
    const end = endFor(start, plan.months);
    chain.push({ plan, start, end });
    if (end >= today) break;
    if (scenario >= 8 && end >= addDays(today, -25)) break; // left to expire
    start = addDays(end, 1);
  }
  // Force a few "ending this week"
  if (scenario === 6 || scenario === 7) {
    const last = chain[chain.length - 1];
    last.end = addDays(today, scenario === 6 ? int(0, 3) : int(4, 7));
    last.start = addDays(last.end, -29);
    last.plan = gymPlans[0];
  }

  for (const c of chain) {
    const discount = rnd() < 0.2 ? 20000 : 0; // ₹200 off sometimes
    const price = c.plan.price - discount;
    const ms = await one(
      `INSERT INTO memberships (member_id, plan_id, plan_name, kind, start_date, end_date, price, discount, created_by, created_at)
       VALUES ($1,$2,$3,'membership',$4,$5,$6,$7,$8,$9) RETURNING id`,
      [m.id, c.plan.id, c.plan.name, c.start, c.end, price, discount, takenBy.id, at(c.start, 9, 30)],
    );
    // Most pay in full; a few owe a balance on their latest plan
    const isLast = c === chain[chain.length - 1];
    const paid = isLast && rnd() < 0.12 ? price - 50000 : price;
    const payDay = isLast && (scenario === 4 || scenario === 5) ? today : c.start <= today ? c.start : today;
    const mode = pick(modes);
    const seq = await next(`doc:receipt:${fy(payDay)}`);
    await q(
      `INSERT INTO payments (member_id, membership_id, amount, taxable, cgst, sgst, mode, reference, doc_type, doc_no, description, paid_at, received_by)
       VALUES ($1,$2,$3,$3,0,0,$4,$5,'receipt',$6,$7,$8,$9)`,
      [
        m.id,
        ms.id,
        paid,
        mode,
        mode === "cash" ? null : `${mode.toUpperCase()}${int(100000, 999999)}`,
        `SFC/R/${fy(payDay)}/${String(seq).padStart(4, "0")}`,
        `${c.plan.name} plan, ${c.start} to ${c.end}`,
        at(payDay, int(6, 20), int(0, 59)),
        pick(staffOnly).id,
      ],
    );
    paymentsAdded++;
  }

  // Personal training for some active members
  if (scenario <= 2 && pt) {
    const ptTrainer = pick(trainers);
    const ptStart = addDays(today, -int(2, 25));
    const ptEnd = endFor(ptStart, 1);
    const ms = await one(
      `INSERT INTO memberships (member_id, plan_id, plan_name, kind, start_date, end_date, price, discount, trainer_id, created_by, created_at)
       VALUES ($1,$2,$3,'pt',$4,$5,$6,0,$9,$7,$8) RETURNING id`,
      [m.id, pt.id, pt.name, ptStart, ptEnd, pt.price, takenBy.id, at(ptStart, 9, 0), ptTrainer.id],
    );
    const seq = await next(`doc:receipt:${fy(ptStart)}`);
    await q(
      `INSERT INTO payments (member_id, membership_id, amount, taxable, mode, doc_type, doc_no, description, paid_at, received_by)
       VALUES ($1,$2,$3,$3,'upi','receipt',$4,$5,$6,$7)`,
      [m.id, ms.id, pt.price, `SFC/R/${fy(ptStart)}/${String(seq).padStart(4, "0")}`, `Personal Training with ${ptTrainer.name}, ${ptStart} to ${ptEnd}`, at(ptStart, 8, 15), pick(staffOnly).id],
    );
    paymentsAdded++;
  }

  // Weekly body checks since joining (max 10)
  const male = p.gender === "male";
  let w = male ? int(62, 98) : int(50, 82);
  const h = male ? int(160, 182) : int(148, 168);
  let fat = male ? int(16, 30) : int(24, 36);
  let waist = male ? int(78, 104) : int(70, 96);
  const weeks = Math.min(10, Math.floor(joinedDaysAgo / 7) + 1);
  const losing = w / (h / 100) ** 2 > 23;
  for (let k = 0; k < weeks; k++) {
    const d = addDays(joined, k * 7);
    if (d > today) break;
    await q(
      `INSERT INTO measurements (member_id, taken_on, weight, height, body_fat, chest, waist, hips, arms, thighs, calves, by_user, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [m.id, d, Math.round(w * 10) / 10, h, Math.round(fat * 10) / 10, int(84, 108), Math.round(waist), int(88, 108), int(27, 38), int(48, 62), int(33, 40), pick(trainers).id, at(d, 7, 0)],
    );
    w += losing ? -(0.3 + rnd() * 0.6) : 0.2 + rnd() * 0.4;
    fat += losing ? -(0.2 + rnd() * 0.4) : -(rnd() * 0.2);
    waist += losing ? -(0.3 + rnd() * 0.7) : rnd() * 0.3;
  }

  // Messages history (already sent, so nothing is waiting to go to a dummy number)
  const email = (await one(`SELECT email FROM members WHERE id = $1`, [m.id])).email;
  if (email) {
    await q(
      `INSERT INTO messages (member_id, channel, "to", template, subject, body, status, created_at, sent_at) VALUES ($1,'email',$2,'welcome',$3,$4,'sent',$5,$5)`,
      [m.id, email, `Welcome to Strong Fitness Club – your Member ID ${code}`, `Hi ${p.name},\n\nWelcome to Strong Fitness Club! Your Member ID is ${code}.\n\n(demo message)`, at(joined, 10, 5)],
    );
  }
  await q(
    `INSERT INTO messages (member_id, channel, "to", template, subject, body, status, created_at, sent_at) VALUES ($1,'whatsapp',$2,'receipt',NULL,$3,'sent',$4,$4)`,
    [m.id, `00000${String(10000 + i).slice(-5)}`, `Hi ${p.name}, we have received your payment. Thank you! (demo message)`, at(joined, 10, 6)],
  );
  if (scenario === 6 || scenario === 7) {
    await q(
      `INSERT INTO messages (member_id, channel, "to", template, subject, body, status, error, created_at) VALUES ($1,'email',$2,$3,$4,$5,'pending','Email sending is not connected yet (Settings → Email connection).',$6)`,
      [m.id, email ?? `${slug}@example.com`, `reminder:demo:${m.id}`, "Your membership ends soon", `Hi ${p.name}, your membership ends this week. Renew at the front desk. (demo message)`, at(today, 8, 0)],
    );
  }
}

const logins = `Demo logins (local only, password for all: ${DEMO_PASSWORD})\n${team.map((t) => `${t.role.padEnd(8)} ${t.email}`).join("\n")}\n`;
writeFileSync("./.data/demo-logins.txt", logins);
console.log(`Added ${team.length} staff/trainers, ${membersAdded} members, ${paymentsAdded} payments, with measurements, messages and sign-ins.`);
await addExtras(q);
console.log("Demo staff logins are listed in .data/demo-logins.txt");
await db.close();
