import type { Job } from "@/lib/jobs";

type Ev = { status: string; changed_at: string };

export type Durations = {
  waitMs: number | null; // ส่งงาน -> มีคนรับครั้งแรก
  toPatientMs: number | null; // ออกเดินทาง -> รับผู้ป่วยแล้ว
  deliverMs: number | null; // รับผู้ป่วยแล้ว -> ส่งเสร็จ
  totalMs: number | null; // ส่งงาน -> จบงาน/ยกเลิก (ยังไม่จบ = null)
  endAt: string | null; // เวลาที่จบงาน/ยกเลิก
};

const ms = (iso: string) => Date.parse(iso);

const lastOf = (events: Ev[], status: string) =>
  [...events].reverse().find((e) => e.status === status)?.changed_at ?? null;

const diff = (from: string | null, to: string | null): number | null => {
  if (!from || !to) return null;
  const d = ms(to) - ms(from);
  return Number.isFinite(d) && d >= 0 ? d : null;
};

// คำนวณระยะเวลาแต่ละช่วงของใบงานจากไทม์ไลน์สถานะ
export function computeDurations(
  job: Pick<Job, "created_at">,
  events: Ev[]
): Durations {
  const firstAccepted = events.find((e) => e.status === "accepted")?.changed_at ?? null;
  const completed = lastOf(events, "completed");
  const cancelled = lastOf(events, "cancelled");
  const endAt = completed ?? cancelled;

  return {
    waitMs: diff(job.created_at, firstAccepted),
    toPatientMs: diff(lastOf(events, "heading"), lastOf(events, "picked_up")),
    deliverMs: diff(lastOf(events, "picked_up"), completed),
    totalMs: diff(job.created_at, endAt),
    endAt,
  };
}