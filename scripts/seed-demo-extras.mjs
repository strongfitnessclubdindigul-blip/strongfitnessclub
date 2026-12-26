/**
 * Second part of the demo data (called by seed-demo.mjs): attendance, personal training
 * sheets, enquiries, diet and workout plans, part payments, salaries and expenses.
 * Local database only.
 */
const addDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const at = (iso, h, m) => new Date(`${iso}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+05:30`);

export async function clearExtras(q) {
  if (!(await q(`SELECT to_regclass('public.attendance') AS t`)).rows[0].t) return;
  const ids = (await q(`SELECT id FROM members WHERE notes = '[demo]'`)).rows.map((r) => r.id);
  const uids = (await q(`SELECT id FROM users WHERE email LIKE '%@demo.local'`)).rows.map((r) => r.id);
  await q(`DELETE FROM attendance WHERE member_id = ANY($1) OR user_id = ANY($2)`, [ids, uids]);
  await q(`DELETE FROM pt_sessions WHERE member_id = ANY($1)`, [ids]);
  await q(`DELETE FROM diet_plans WHERE member_id = ANY($1)`, [ids]);
  await q(`DELETE FROM enquiries WHERE notes LIKE '%[demo]'`);
  if (!(await q(`SELECT to_regclass('public.expenses') AS t`)).rows[0].t) return;
  const people = (await q(`SELECT user_id AS id FROM employees WHERE notes = '[demo]'`)).rows.map((r) => r.id);
  await q(`DELETE FROM expenses WHERE notes = '[demo]'`);
  await q(`DELETE FROM workout_plans WHERE member_id = ANY($1)`, [ids]);
  await q(`DELETE FROM salary_payments WHERE user_id = ANY($1)`, [people]);
  await q(`DELETE FROM attendance WHERE user_id = ANY($1)`, [people]);
  await q(`DELETE FROM employees WHERE user_id = ANY($1)`, [people]);
  await q(`DELETE FROM users WHERE id = ANY($1) AND role = 'helper'`, [people]);
}

const monthBack = (iso, n) => {
  const [y, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - n, 1)).toISOString().slice(0, 7);
};

/** Part payments, special prices, workout plans, salaries and expenses. */
async function addMoney(q) {
  if (!(await q(`SELECT to_regclass('public.expenses') AS t`)).rows[0].t) {
    console.log("Salaries, expenses and workout plans need the new tables. Run `npm run dev`, open /admin once, stop it and run this again.");
    return;
  }
  if ((await q(`SELECT 1 FROM employees WHERE notes = '[demo]' LIMIT 1`)).rows.length) return;
  const today = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  const members = (await q(`SELECT id FROM members WHERE notes = '[demo]' ORDER BY id`)).rows;
  if (!members.length) return;

  // A promised date for every unpaid balance: some late, some today, some coming
  const owing = (
    await q(
      `SELECT ms.id FROM memberships ms JOIN members m ON m.id = ms.member_id AND m.notes = '[demo]'
       WHERE ms.price > (SELECT coalesce(sum(amount), 0) FROM payments p WHERE p.membership_id = ms.id AND NOT p.voided) ORDER BY ms.id`,
    )
  ).rows;
  const offsets = [-4, 5, 0, 10, 2, -9];
  for (const [i, o] of owing.entries()) await q(`UPDATE memberships SET due_date = $2 WHERE id = $1`, [o.id, addDays(today, offsets[i % offsets.length])]);

  const monthly = (await q(`SELECT id FROM plans WHERE kind = 'membership' AND active ORDER BY months, sort LIMIT 1`)).rows[0];
  if (monthly) await q(`UPDATE members SET fixed_price = 100000, fixed_plan_id = $1, fixed_note = 'Student' WHERE id = ANY($2)`, [monthly.id, members.slice(0, 2).map((m) => m.id)]);

  // Workout plans
  const trainer = (await q(`SELECT id FROM users WHERE email LIKE '%@demo.local' AND role = 'trainer' ORDER BY id LIMIT 1`)).rows[0];
  const day = (muscles, work) => ({ muscles, work });
  const basic = [
    day(["Chest", "Triceps"], "Machine chest press: 3 × 12\nTriceps pushdown: 3 × 12"),
    day(["Back", "Biceps"], "Lat pulldown: 3 × 12\nSeated cable row: 3 × 12\nDumbbell curl: 3 × 12"),
    day(["Cardio", "Core"], "Treadmill walk: 25 min\nPlank: 3 × 30 s"),
    day(["Quads", "Glutes", "Calves"], "Leg press: 3 × 12\nBodyweight squat: 3 × 15\nCalf raise: 3 × 15"),
    day(["Shoulders"], "Dumbbell shoulder press: 3 × 12\nLateral raise: 3 × 12"),
    day(["Full body", "Mobility"], "Light circuit: 20 min\nStretching: 10 min"),
    day([], ""),
  ];
  for (const [i, m] of members.slice(0, 6).entries()) {
    const month = i % 2 === 1;
    await q(`INSERT INTO workout_plans (member_id, title, level, period, start_date, days, notes, by_user) VALUES ($1,$2,$3,$4,$5,$6,'Warm up for 10 minutes every day',$7)`, [
      m.id,
      month ? "Muscle building" : "Beginner plan",
      month ? "intermediate" : "basic",
      month ? "monthly" : "weekly",
      addDays(today, -10),
      JSON.stringify(month ? [...basic, ...basic, ...basic, ...basic] : basic),
      trainer?.id ?? null,
    ]);
  }

  // Employees and salaries for the last four months; this month's last due one is still open for two people
  await q(`INSERT INTO users (name, phone, role, password_hash, must_change_password, active) VALUES ('Selvi K', '0000000107', 'helper', '', false, true)`);
  const team = (await q(`SELECT id, role FROM users WHERE (email LIKE '%@demo.local' AND role <> 'owner') OR (role = 'helper' AND phone = '0000000107' AND email IS NULL) ORDER BY id`)).rows;
  const jobs = {
    staff: ["Front desk", 1400000, "Admissions, payments, calls and enquiries", "9 AM – 6 PM"],
    trainer: ["Floor trainer", 1600000, "Floor training, workout plans, machine safety", "5:30–10 AM, 4–9 PM"],
    helper: ["Cleaning", 800000, "Floor, washrooms and machines, twice a day", "6–9 AM, 4–6 PM"],
  };
  const first = monthBack(today, 4);
  for (const [i, u] of team.entries()) {
    const [job, salary, work, shift] = jobs[u.role] ?? jobs.staff;
    await q(
      `INSERT INTO employees (user_id, job_title, responsibilities, benefits, shift, joined_on, salary_rates, salary_day, notes) VALUES ($1,$2,$3,'Weekly off, free gym membership',$4,$5,$6,5,'[demo]') ON CONFLICT DO NOTHING`,
      [u.id, job, work, shift, addDays(today, -170), JSON.stringify([{ from: first, amount: salary }])],
    );
    for (let n = 4; n >= 1; n--) {
      const m = monthBack(today, n);
      const paidOn = `${monthBack(today, n - 1)}-05`;
      if (paidOn > today || (n === 1 && i < 2)) continue;
      await q(`INSERT INTO salary_payments (user_id, month, kind, amount, paid_on, mode) VALUES ($1,$2,'salary',$3,$4,'bank')`, [u.id, m, salary, paidOn]);
      if (n === 2 && u.role === "trainer" && i % 2 === 0) await q(`INSERT INTO salary_payments (user_id, month, kind, amount, paid_on, mode, note) VALUES ($1,$2,'incentive',100000,$3,'cash','Most new clients')`, [u.id, m, paidOn]);
    }
  }

  // Expenses for six months
  const cats = (await q(`SELECT id, name FROM expense_categories WHERE active ORDER BY sort, id`)).rows;
  const base = [420000, 60000, 99900, 180000, 250000, 120000];
  let bills = 0;
  for (let n = 5; n >= 0; n--)
    for (const [i, c] of cats.entries()) {
      if (i >= base.length && (i + n) % 4) continue;
      const on = `${monthBack(today, n)}-${String(3 + ((i * 3) % 20)).padStart(2, "0")}`;
      if (on > today || (n === 0 && i === 2)) continue;
      await q(`INSERT INTO expenses (category_id, amount, spent_on, mode, notes) VALUES ($1,$2,$3,$4,'[demo]')`, [c.id, (base[i] ?? 350000) + n * 3500, on, i % 2 ? "upi" : "cash"]);
      bills++;
    }
  console.log(`Added ${owing.length} balance dates, workout plans, ${team.length} employees with salaries and ${bills} expenses.`);
}

export async function addExtras(q) {
  await addVisits(q);
  await addMoney(q);
}

async function addVisits(q) {
  if (!(await q(`SELECT to_regclass('public.attendance') AS t`)).rows[0].t) {
    console.log("Attendance, PT sheets and enquiries need the new tables. Run `npm run dev`, open /admin once, stop it and run this again.");
    return;
  }
  const members = (await q(`SELECT id, (SELECT max(end_date)::text FROM memberships ms WHERE ms.member_id = members.id AND ms.kind = 'membership') AS ends FROM members WHERE notes = '[demo]' ORDER BY id`)).rows;
  const ids = members.map((m) => m.id);
  if (!ids.length || (await q(`SELECT 1 FROM attendance WHERE member_id = ANY($1) LIMIT 1`, [ids])).rows.length) return;

  let seed = 77;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const now = new Date();
  const today = new Date(now.getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
  const sunday = (d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 0;

  // Attendance for the last 30 days. Every ninth member stopped coming ten days ago.
  let visits = 0;
  for (const [i, m] of members.entries()) {
    const often = 0.45 + rnd() * 0.45;
    for (let d = 30; d >= 0; d--) {
      const day = addDays(today, -d);
      if ((m.ends && m.ends < day) || rnd() > often || (i % 9 === 0 && d < 10)) continue;
      const inAt = at(day, sunday(day) ? int(7, 8) : i % 3 ? int(17, 20) : int(5, 8), int(0, 59));
      if (inAt > now) continue;
      const outAt = new Date(inAt.getTime() + int(50, 95) * 60000);
      await q(`INSERT INTO attendance (member_id, day, in_at, out_at, method) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`, [m.id, day, inAt, outAt < now ? outAt : null, rnd() < 0.7 ? "scan" : "self"]);
      visits++;
    }
  }
  const team = (await q(`SELECT id, role FROM users WHERE email LIKE '%@demo.local'`)).rows;
  for (const u of team)
    for (let d = 30; d >= 0; d--) {
      const day = addDays(today, -d);
      if (rnd() < 0.1) continue;
      const inAt = at(day, u.role === "trainer" ? 5 : 6, int(5, 50));
      if (inAt > now) continue;
      const outAt = at(day, sunday(day) ? 10 : 21, int(0, 20));
      await q(`INSERT INTO attendance (user_id, day, in_at, out_at, method) VALUES ($1,$2,$3,$4,'self') ON CONFLICT DO NOTHING`, [u.id, day, inAt, outAt < now ? outAt : null]);
    }

  // Personal training sheets up to yesterday
  const split = ["Chest and triceps: bench press 4×10, incline dumbbell 3×12, pushdown 3×15", "Back and biceps: lat pulldown 4×12, seated row 3×12, curls 3×12", "Legs: squat 4×8, leg press 3×12, calf raise 4×15", "Shoulders and core: overhead press 4×10, lateral raise 3×15, plank 3×45 s", "Cardio and mobility: treadmill 20 min, stretching"];
  const pts = (await q(`SELECT id, member_id, trainer_id, start_date::text AS s, end_date::text AS e FROM memberships WHERE kind = 'pt' AND stopped_at IS NULL AND member_id = ANY($1)`, [ids])).rows;
  for (const p of pts) {
    let extra = 0;
    for (let day = p.s, n = 0; day < today && day <= p.e; day = addDays(day, 1), n++) {
      if (sunday(day)) continue;
      const r = rnd();
      const trainer = r > 0.06;
      const member = r > 0.16 || r <= 0.06;
      if (!trainer) extra++;
      const held = trainer && member;
      await q(
        `INSERT INTO pt_sessions (membership_id, member_id, trainer_id, day, trainer_present, member_present, start_time, end_time, workout, next_workout, by_user) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$3) ON CONFLICT DO NOTHING`,
        [p.id, p.member_id, p.trainer_id, day, trainer, member, held ? "06:30" : null, held ? "07:30" : null, held ? split[n % 5] : null, split[(n + 1) % 5].split(":")[0]],
      );
    }
    await q(`UPDATE memberships SET end_date = end_date + $2::int, extended_days = $2::int WHERE id = $1`, [p.id, extra]);
  }

  const people = [
    ["Aravind", "whatsapp", "Membership prices", "new", true, 0],
    ["Lakshmi Priya", "walk-in", "Weight loss", "contacted", false, 0],
    ["Sanjay", "instagram", "Personal training", "new", false, 1],
    ["Bharathi", "phone", "Annual plan", "visited", false, 3],
    ["Yusuf", "walk-in", "Powerlifting", "closed", false, null],
  ];
  for (const [i, [name, source, interest, status, call, follow]] of people.entries())
    await q(`INSERT INTO enquiries (name, phone, source, interest, status, wants_call, follow_up_on, notes, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,'Sample enquiry [demo]',$8)`, [name, `00002${10000 + i}`, source, interest, status, call, follow === null ? null : addDays(today, follow), at(addDays(today, -i - 1), 11, 5 * i)]);

  for (const p of pts.slice(0, 4))
    await q(`INSERT INTO diet_plans (member_id, title, body, by_user) VALUES ($1,'Fat loss diet',$2,$3)`, [p.member_id, "Early morning: warm water, 5 soaked almonds\nBreakfast: 3 idli with sambar, 2 boiled eggs\nLunch: 1 cup rice, dal, vegetables, curd\nEvening: green tea, sundal\nDinner: 2 chapati with paneer or chicken", p.trainer_id]);
  console.log(`Added ${visits} visits, ${pts.length} training sheets, ${people.length} enquiries and diet plans.`);
}
