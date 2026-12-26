/**
 * Second part of the demo data (called by seed-demo.mjs): attendance, personal training
 * sheets, enquiries and diet plans for the demo members. Local database only.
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
}

export async function addExtras(q) {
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
