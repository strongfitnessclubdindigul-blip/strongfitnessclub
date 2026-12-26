import { boolean, date, integer, jsonb, pgTable, real, serial, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Admin database schema. Keep in sync with ./migrate.ts (plain SQL, idempotent).
 * Money is stored in paise (integer) so GST maths never has rounding drift.
 */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").unique(), // empty for helpers, who have no admin login
  phone: text("phone"),
  role: text("role").$type<Role>().notNull(),
  passwordHash: text("password_hash").notNull(),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the cookie token
  userId: integer("user_id").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  userAgent: text("user_agent"),
});

export const loginLogs = pgTable("login_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  email: text("email").notNull(),
  success: boolean("success").notNull(),
  ip: text("ip"),
  userAgent: text("user_agent"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});

export const plans = pgTable("plans", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").$type<"membership" | "pt">().notNull().default("membership"),
  months: integer("months").notNull(),
  price: integer("price").notNull(), // paise
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export const members = pgTable("members", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  gender: text("gender"),
  dob: date("dob"),
  phone: text("phone").notNull(),
  email: text("email"),
  address: text("address"),
  emergencyName: text("emergency_name"),
  emergencyPhone: text("emergency_phone"),
  altPhone: text("alt_phone"),
  emergency2Name: text("emergency2_name"),
  emergency2Phone: text("emergency2_phone"),
  idType: text("id_type"),
  idPhoto: text("id_photo"), // photo of the ID proof (JPEG data URL)
  extra: jsonb("extra").$type<ExtraField[]>(), // details added by hand
  fixedPrice: integer("fixed_price"), // paise: special price used at every renewal
  fixedPlanId: integer("fixed_plan_id"), // … of this plan
  fixedNote: text("fixed_note"), // e.g. "Student"
  bloodGroup: text("blood_group"),
  healthNotes: text("health_notes"),
  batch: text("batch"),
  guardianName: text("guardian_name"),
  photo: text("photo"), // small JPEG data URL (resized in the browser)
  signature: text("signature"), // PNG data URL
  paperFront: text("paper_front"), // photo of the old register / admission form (front)
  paperBack: text("paper_back"), // … and back
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  consentWhatsapp: boolean("consent_whatsapp").notNull().default(true),
  consentOffers: boolean("consent_offers").notNull().default(false),
  cardToken: text("card_token").notNull().unique(),
  notes: text("notes"),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const memberships = pgTable("memberships", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull(),
  planId: integer("plan_id"),
  planName: text("plan_name").notNull(),
  kind: text("kind").$type<"membership" | "pt">().notNull().default("membership"),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  price: integer("price").notNull(), // paise, after discount
  discount: integer("discount").notNull().default(0), // paise
  dueDate: date("due_date"), // when the unpaid balance is promised
  priceNote: text("price_note"), // why the price is special
  trainerId: integer("trainer_id"), // personal training: the assigned trainer
  stoppedAt: timestamp("stopped_at", { withTimezone: true }), // ended early (PT stopped)
  stopReason: text("stop_reason"),
  extendedDays: integer("extended_days").notNull().default(0), // PT: days added because the trainer was absent
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull(),
  membershipId: integer("membership_id"),
  amount: integer("amount").notNull(), // paise, total received
  base: integer("base"), // paise that count towards the plan price (differs from amount only when GST is added on top)
  taxable: integer("taxable").notNull(),
  cgst: integer("cgst").notNull().default(0),
  sgst: integer("sgst").notNull().default(0),
  mode: text("mode").$type<PayMode>().notNull(),
  reference: text("reference"),
  docType: text("doc_type").$type<DocType>().notNull(),
  docNo: text("doc_no").notNull().unique(),
  description: text("description").notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
  receivedBy: integer("received_by"),
  voided: boolean("voided").notNull().default(false),
  voidReason: text("void_reason"),
});

export const measurements = pgTable("measurements", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull(),
  takenOn: date("taken_on").notNull(),
  weight: real("weight"),
  height: real("height"),
  bodyFat: real("body_fat"),
  chest: real("chest"),
  waist: real("waist"),
  hips: real("hips"),
  arms: real("arms"),
  thighs: real("thighs"),
  calves: real("calves"),
  bp: text("bp"), // e.g. "120/80"
  bloodSugar: real("blood_sugar"), // mg/dL
  hemoglobin: real("hemoglobin"), // g/dL
  fattyLiver: text("fatty_liver"), // No / Grade 1 / 2 / 3
  notes: text("notes"),
  byUser: integer("by_user"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id"),
  channel: text("channel").$type<"email" | "whatsapp">().notNull(),
  to: text("to").notNull(),
  template: text("template").notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  status: text("status").$type<"pending" | "sent" | "failed" | "skipped">().notNull().default("pending"),
  error: text("error"),
  params: jsonb("params").$type<string[]>(), // values for the approved WhatsApp template
  offerId: integer("offer_id"),
  waMessageId: text("wa_message_id"), // Meta's id, used for delivery failures
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

/** WhatsApp conversations: messages received by the webhook ("in") and replies from the bot or staff ("out"). */
export const waInbound = pgTable("wa_inbound", {
  id: serial("id").primaryKey(),
  waId: text("wa_id").notNull(), // sender number, e.g. 9198xxxxxxxx
  name: text("name"),
  body: text("body"),
  type: text("type").notNull(),
  messageId: text("message_id").unique(),
  memberId: integer("member_id"),
  direction: text("direction").$type<"in" | "out">().notNull().default("in"),
  byUser: integer("by_user"), // staff member who replied; empty = bot
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per person per day (unique indexes in migrate.ts). Either memberId or userId is set. */
export const attendance = pgTable("attendance", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id"),
  userId: integer("user_id"),
  day: date("day").notNull(), // India date
  inAt: timestamp("in_at", { withTimezone: true }).notNull().defaultNow(),
  outAt: timestamp("out_at", { withTimezone: true }),
  method: text("method").$type<AttendanceMethod>().notNull(),
  byUser: integer("by_user"),
});

/** Personal training sheet: one row per training day. */
export const ptSessions = pgTable("pt_sessions", {
  id: serial("id").primaryKey(),
  membershipId: integer("membership_id").notNull(),
  memberId: integer("member_id").notNull(),
  trainerId: integer("trainer_id"),
  day: date("day").notNull(),
  trainerPresent: boolean("trainer_present").notNull(),
  memberPresent: boolean("member_present").notNull(),
  startTime: text("start_time"), // "06:30"
  endTime: text("end_time"),
  workout: text("workout"),
  nextWorkout: text("next_workout"),
  notes: text("notes"),
  byUser: integer("by_user"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const enquiries = pgTable("enquiries", {
  id: serial("id").primaryKey(),
  name: text("name"),
  phone: text("phone").notNull(), // 10 digits, or the full WhatsApp number for foreign numbers
  source: text("source").$type<EnquirySource>().notNull(),
  interest: text("interest"),
  status: text("status").$type<EnquiryStatus>().notNull().default("new"),
  wantsCall: boolean("wants_call").notNull().default(false),
  notes: text("notes"),
  followUpOn: date("follow_up_on"),
  memberId: integer("member_id"),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const offers = pgTable("offers", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  code: text("code"),
  body: text("body").notNull(),
  validTill: date("valid_till"),
  audience: text("audience").$type<OfferAudience>().notNull(),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dietPlans = pgTable("diet_plans", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  byUser: integer("by_user"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Workout plan of a member. memberId empty = saved template. One entry per day: 7 (weekly) or 28 (monthly), Monday first. */
export const workoutPlans = pgTable("workout_plans", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id"),
  title: text("title").notNull(),
  level: text("level").$type<WorkoutLevel>().notNull(),
  period: text("period").$type<WorkoutPeriod>().notNull(),
  startDate: date("start_date").notNull(),
  days: jsonb("days").$type<WorkoutDay[]>().notNull(),
  notes: text("notes"),
  byUser: integer("by_user"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Employment details, kept apart from the login (users) so salaries never travel with it. */
export const employees = pgTable("employees", {
  userId: integer("user_id").primaryKey(),
  jobTitle: text("job_title"),
  responsibilities: text("responsibilities"),
  benefits: text("benefits"),
  shift: text("shift"),
  altPhone: text("alt_phone"),
  address: text("address"),
  emergencyName: text("emergency_name"),
  emergencyPhone: text("emergency_phone"),
  photo: text("photo"),
  idPhoto: text("id_photo"),
  joinedOn: date("joined_on"),
  leftOn: date("left_on"),
  salaryRates: jsonb("salary_rates").$type<SalaryRate[]>().notNull().default([]),
  salaryDay: integer("salary_day"), // a month's salary is due on this day of the next month
  payTo: text("pay_to"), // UPI or bank details for the salary
  notes: text("notes"),
  extra: jsonb("extra").$type<ExtraField[]>(),
});

export const salaryPayments = pgTable("salary_payments", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  month: text("month").notNull(), // "2026-12": the month this money is for
  kind: text("kind").$type<SalaryKind>().notNull(),
  amount: integer("amount").notNull(), // paise
  settles: boolean("settles").notNull().default(false), // nothing more to pay for the month (leave deducted)
  paidOn: date("paid_on").notNull(),
  mode: text("mode").$type<PayMode>().notNull(),
  note: text("note"),
  byUser: integer("by_user"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const expenseCategories = pgTable("expense_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").notNull(),
  title: text("title"),
  amount: integer("amount").notNull(), // paise
  spentOn: date("spent_on").notNull(),
  mode: text("mode").$type<PayMode>().notNull(),
  paidTo: text("paid_to"),
  billNo: text("bill_no"),
  billPhoto: text("bill_photo"),
  notes: text("notes"),
  extra: jsonb("extra").$type<ExtraField[]>(),
  byUser: integer("by_user"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  detail: jsonb("detail"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export const counters = pgTable("counters", {
  key: text("key").primaryKey(),
  value: integer("value").notNull(),
});

/** "helper" = cleaner, security… on the staff list for salary and attendance, without an admin login. */
export type Role = "owner" | "staff" | "trainer" | "helper";
export type ExtraField = { label: string; value: string };
export type WorkoutLevel = "basic" | "intermediate" | "advanced";
export type WorkoutPeriod = "weekly" | "monthly";
export type WorkoutDay = { muscles: string[]; work: string };
export type SalaryRate = { from: string; amount: number }; // from "2026-12", paise per month
export type SalaryKind = "salary" | "advance" | "bonus" | "incentive";
export type AttendanceMethod = "scan" | "self" | "manual";
export type EnquirySource = "whatsapp" | "walk-in" | "phone" | "instagram" | "website" | "other";
export type EnquiryStatus = "new" | "contacted" | "visited" | "joined" | "closed";
export type OfferAudience = "all" | "active" | "expiring" | "expired";
export type PayMode = "cash" | "upi" | "card" | "bank";
export type DocType = "receipt" | "tax_invoice" | "bill_of_supply";
