import { boolean, date, integer, jsonb, pgTable, real, serial, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Admin database schema. Keep in sync with ./migrate.ts (plain SQL, idempotent).
 * Money is stored in paise (integer) so GST maths never has rounding drift.
 */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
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
  trainerId: integer("trainer_id"), // personal training: the assigned trainer
  stoppedAt: timestamp("stopped_at", { withTimezone: true }), // ended early (PT stopped)
  stopReason: text("stop_reason"),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull(),
  membershipId: integer("membership_id"),
  amount: integer("amount").notNull(), // paise, total received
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
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

/** Messages that arrive on the gym WhatsApp number (via the Cloud API webhook). */
export const waInbound = pgTable("wa_inbound", {
  id: serial("id").primaryKey(),
  waId: text("wa_id").notNull(), // sender number, e.g. 9198xxxxxxxx
  name: text("name"),
  body: text("body"),
  type: text("type").notNull(),
  messageId: text("message_id").unique(),
  memberId: integer("member_id"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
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

export type Role = "owner" | "staff" | "trainer";
export type PayMode = "cash" | "upi" | "card" | "bank";
export type DocType = "receipt" | "tax_invoice" | "bill_of_supply";
