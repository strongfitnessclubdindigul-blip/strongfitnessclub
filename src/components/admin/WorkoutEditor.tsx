"use client";

import { useId, useState } from "react";
import type { WorkoutDay, WorkoutLevel, WorkoutPeriod } from "@/lib/db/schema";
import { dayNames, daysIn, isRest, levelLabel, muscleNames, periodLabel } from "@/lib/admin/workout";
import { Field } from "./ui";
import { inputCls } from "./styles";

export type WorkoutDraft = { title: string; level: WorkoutLevel; period: WorkoutPeriod; startDate: string; days: WorkoutDay[]; notes: string | null };

const blank = (): WorkoutDay => ({ muscles: [], work: "" });

/** Weekly or 4-week plan: muscles and workouts for every day. Goes inside an ActionForm. */
export function WorkoutEditor({ initial, templates = [], exercises, today }: { initial?: WorkoutDraft; templates?: (WorkoutDraft & { id: number })[]; exercises: string[]; today: string }) {
  const listId = useId();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [level, setLevel] = useState<WorkoutLevel>(initial?.level ?? "basic");
  const [period, setPeriod] = useState<WorkoutPeriod>(initial?.period ?? "weekly");
  const [days, setDays] = useState<WorkoutDay[]>(() => Array.from({ length: 28 }, (_, i) => initial?.days[i] ?? blank()));
  const [week, setWeek] = useState(0);

  const set = (i: number, d: Partial<WorkoutDay>) => setDays((all) => all.map((x, k) => (k === i ? { ...x, ...d } : x)));
  const offset = period === "monthly" ? week * 7 : 0;

  return (
    <div className="space-y-4">
      {templates.length > 0 && (
        <Field label="Start from a saved template">
          <select
            defaultValue=""
            onChange={(e) => {
              const t = templates.find((x) => String(x.id) === e.target.value);
              if (!t) return;
              setTitle(t.title);
              setLevel(t.level);
              setPeriod(t.period);
              setDays(Array.from({ length: 28 }, (_, i) => t.days[i] ?? blank()));
              setWeek(0);
            }}
            className={inputCls}
          >
            <option value="">Empty plan</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} · {levelLabel[t.level]} · {periodLabel[t.period]}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Plan name">
          <input name="title" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${levelLabel[level]} plan`} className={inputCls} />
        </Field>
        <Field label="Starts on">
          <input name="startDate" type="date" required defaultValue={initial?.startDate ?? today} className={inputCls} />
        </Field>
        <Field label="Level">
          <select name="level" value={level} onChange={(e) => setLevel(e.target.value as WorkoutLevel)} className={inputCls}>
            {Object.entries(levelLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Plan for">
          <select name="period" value={period} onChange={(e) => setPeriod(e.target.value as WorkoutPeriod)} className={inputCls}>
            {Object.entries(periodLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {period === "monthly" && (
        <div className="flex flex-wrap items-center gap-2">
          {[0, 1, 2, 3].map((w) => (
            <button key={w} type="button" aria-pressed={week === w} onClick={() => setWeek(w)} className="min-h-11 rounded-lg border border-line px-4 text-sm text-muted aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:font-semibold aria-pressed:text-ink">
              Week {w + 1}
            </button>
          ))}
          <button type="button" onClick={() => setDays((all) => all.map((_, i) => all[offset + (i % 7)]))} className="min-h-11 px-2 text-sm text-brand hover:underline">
            Copy week {week + 1} to all weeks
          </button>
        </div>
      )}

      <datalist id={listId}>
        {exercises.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      <ul className="space-y-3">
        {dayNames.map((name, d) => {
          const i = offset + d;
          return <DayFields key={i} name={name} day={days[i]} listId={listId} onChange={(v) => set(i, v)} />;
        })}
      </ul>
      <input type="hidden" name="days" value={JSON.stringify(days.slice(0, daysIn(period)))} />
      <Field label="Notes for the member">
        <textarea name="notes" rows={2} maxLength={1000} defaultValue={initial?.notes ?? ""} placeholder="e.g. Warm up for 10 minutes every day" className={inputCls} />
      </Field>
    </div>
  );
}

function DayFields({ name, day, listId, onChange }: { name: string; day: WorkoutDay; listId: string; onChange: (d: Partial<WorkoutDay>) => void }) {
  const [ex, setEx] = useState("");
  const [sets, setSets] = useState("");
  const add = () => {
    if (!ex.trim()) return;
    onChange({ work: `${day.work ? `${day.work.trimEnd()}\n` : ""}${ex.trim()}${sets.trim() ? `: ${sets.trim()}` : ""}` });
    setEx("");
    setSets("");
  };
  // Enter adds the exercise instead of saving the whole plan
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    add();
  };
  return (
    <li>
      <fieldset className="min-w-0 rounded-xl border border-line p-4">
        <legend className="px-1 font-semibold">
          {name} {isRest(day) && <span className="font-normal text-subtle">rest</span>}
        </legend>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${name}: muscles`}>
          {muscleNames.map((m) => {
            const on = day.muscles.includes(m);
            return (
              <button key={m} type="button" aria-pressed={on} onClick={() => onChange({ muscles: on ? day.muscles.filter((x) => x !== m) : [...day.muscles, m] })} className="min-h-10 rounded-lg border border-line px-3 text-sm text-muted hover:text-paper aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand">
                {m}
              </button>
            );
          })}
        </div>
        <div className="mt-3 grid grid-cols-[1.6fr_1fr_auto] items-end gap-2">
          <Field label="Exercise">
            <input list={listId} value={ex} onChange={(e) => setEx(e.target.value)} onKeyDown={onEnter} className={inputCls} />
          </Field>
          <Field label="Sets × reps">
            <input value={sets} onChange={(e) => setSets(e.target.value)} onKeyDown={onEnter} placeholder="4 × 10" className={inputCls} />
          </Field>
          <button type="button" onClick={add} className="btn btn-secondary !px-4">
            Add
          </button>
        </div>
        <label className="mt-3 block">
          <span className="sr-only">{name}: workouts</span>
          <textarea rows={Math.max(3, day.work.split("\n").length)} maxLength={1500} value={day.work} onChange={(e) => onChange({ work: e.target.value })} placeholder="One exercise per line. Leave empty for a rest day." className={`${inputCls} !mt-0`} />
        </label>
      </fieldset>
    </li>
  );
}
