import type { SessionUser } from "@/lib/auth";

/** The owner can fill or correct any sheet, a trainer only their own clients. Staff can read. */
export const canFillSheet = (me: Pick<SessionUser, "id" | "role">, ms: { trainerId: number | null }) => me.role === "owner" || (me.role === "trainer" && ms.trainerId === me.id);
export const canSeeSheet = (me: Pick<SessionUser, "id" | "role">, ms: { trainerId: number | null }) => me.role !== "trainer" || ms.trainerId === me.id;
