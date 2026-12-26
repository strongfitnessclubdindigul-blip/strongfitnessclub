"use client";

import { useState } from "react";
import type { ExtraField, Role } from "@/lib/db/schema";
import { ExtraFields, PhotoInput, Section } from "./FormParts";
import { Field } from "./ui";
import { inputCls } from "./styles";

export type StaffDefaults = Partial<{
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  jobTitle: string | null;
  responsibilities: string | null;
  benefits: string | null;
  shift: string | null;
  altPhone: string | null;
  address: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  photo: string | null;
  idPhoto: string | null;
  joinedOn: string | null;
  leftOn: string | null;
  payTo: string | null;
  notes: string | null;
  extra: ExtraField[] | null;
}>;

/** Every detail of one employee. Used to add a person (with salary) and to edit them. */
export function StaffFields({ d = {}, today, isNew = false }: { d?: StaffDefaults; today: string; isNew?: boolean }) {
  const [role, setRole] = useState<Role>(d.role ?? "staff");
  const text = (name: keyof StaffDefaults, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <Field label={label} hint={hint}>
      <input name={name} defaultValue={(d[name] as string | null | undefined) ?? ""} className={inputCls} {...props} />
    </Field>
  );
  return (
    <div className="space-y-4">
      <Section title="Person and role">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("name", "Full name *", { required: true })}
          <Field label="Role *">
            <select name="role" value={role} onChange={(e) => setRole(e.target.value as Role)} className={inputCls}>
              <option value="staff">Staff: members, payments, messages</option>
              <option value="trainer">Trainer: members, workouts and body checks</option>
              <option value="helper">Helper: no admin login (cleaner, security…)</option>
              <option value="owner">Owner: everything</option>
            </select>
          </Field>
          {role !== "helper" && text("email", "Email (used to sign in) *", { type: "email", required: true })}
          {text("jobTitle", "Job title", { maxLength: 80, placeholder: "e.g. Front desk, Head trainer" })}
          {text("phone", "Mobile number", { type: "tel", inputMode: "tel", maxLength: 30 })}
          {text("altPhone", "Other number", { type: "tel", inputMode: "tel", maxLength: 30 })}
          <div>
            <span className="text-sm font-medium text-muted">Photo</span>
            <div className="mt-2">
              <PhotoInput initial={d.photo} />
            </div>
          </div>
        </div>
      </Section>
      <Section title="Work">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("joinedOn", "Joined on", { type: "date", ...(isNew ? { defaultValue: today } : {}) })}
          {isNew ? null : text("leftOn", "Left on", { type: "date" }, "Fill only when they stop working here.")}
          {text("shift", "Working hours", { maxLength: 100, placeholder: "e.g. 5:30–10 AM, 4–9 PM" })}
          <Field label="Responsibilities" className="sm:col-span-2">
            <textarea name="responsibilities" rows={3} maxLength={2000} defaultValue={d.responsibilities ?? ""} placeholder="What this person takes care of" className={inputCls} />
          </Field>
          <Field label="Benefits" className="sm:col-span-2">
            <textarea name="benefits" rows={2} maxLength={1000} defaultValue={d.benefits ?? ""} placeholder="e.g. Weekly off on Sunday, free membership, festival bonus" className={inputCls} />
          </Field>
        </div>
      </Section>
      {isNew && (
        <Section title="Salary">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Monthly salary (₹)" hint="Counted from this month.">
              <input name="salary" type="number" min={0} step="0.01" inputMode="decimal" className={inputCls} />
            </Field>
            <SalaryDay />
          </div>
        </Section>
      )}
      <Section title="Address, emergency contact and ID" defaultOpen={!isNew}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Address" className="sm:col-span-2">
            <textarea name="address" rows={2} maxLength={500} defaultValue={d.address ?? ""} className={inputCls} />
          </Field>
          {text("emergencyName", "Emergency contact name", { maxLength: 80 })}
          {text("emergencyPhone", "Emergency contact number", { type: "tel", inputMode: "tel", maxLength: 30 })}
          <Field label="Salary is paid to" hint="UPI ID or bank account" className="sm:col-span-2">
            <input name="payTo" maxLength={300} defaultValue={d.payTo ?? ""} className={inputCls} />
          </Field>
          <div className="sm:col-span-2">
            <span className="text-sm font-medium text-muted">ID proof</span>
            <div className="mt-2">
              <PhotoInput name="idPhoto" initial={d.idPhoto} size={1200} quality={0.7} label="Photo of the ID" />
            </div>
          </div>
          <Field label="Notes" className="sm:col-span-2">
            <textarea name="notes" rows={2} maxLength={1000} defaultValue={d.notes ?? ""} className={inputCls} />
          </Field>
          <div className="sm:col-span-2">
            <ExtraFields initial={d.extra} hint="e.g. Certificate, Experience, Uniform size" />
          </div>
        </div>
      </Section>
    </div>
  );
}

export function SalaryDay({ value }: { value?: number | null }) {
  return (
    <Field label="Salary date (day of the month)" hint="December's salary is due on this day in January.">
      <input name="salaryDay" type="number" min={1} max={31} inputMode="numeric" defaultValue={value ?? 1} className={inputCls} />
    </Field>
  );
}
