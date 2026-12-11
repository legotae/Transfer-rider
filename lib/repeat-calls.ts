import { type Job, formatTime } from "@/lib/jobs";
import { bangkokDateOf } from "@/lib/dates";

// รอบเรียกซ้ำที่เกิดขึ้นกับใบงานหนึ่งใบ (k = ครั้งที่ตามตารางเวลา, at = เวลาที่ครบรอบ)
export type CallEntry = { k: number; at: string };

type Ev = { status: string; changed_at: string };

const MAX_CALLS = 500;

// คำนวณว่าใบงานนี้ถูกเรียกซ้ำกี่ครั้ง เวลาเท่าไหร่ จากกติกาเดียวกับป้ายบนการ์ดและเสียงเรียกซ้ำ
//   ครั้งที่ 1 = ทันทีที่เกินเวลา (due_at), ครั้งที่ 2, 3, ... = ทุก repeat_every_min นาทีหลังจากนั้น
//   นับเฉพาะรอบที่ตกอยู่ในช่วงที่ใบงาน "รอรับงาน" (ตั้งแต่ส่งงานจนมีคนรับ / ตั้งแต่ปล่อยคืนจนมีคนรับอีกครั้ง)
// คืน null ถ้าคำนวณไม่ได้ (ไม่มีเวลากำหนดหรือไม่มีไทม์ไลน์) ให้ผู้เรียกใช้ค่าสำรองแทน
export function computeCalls(
  job: Pick<Job, "due_at" | "repeat_every_min" | "created_at" | "status">,
  events: Ev[]
): CallEntry[] | null {
  if (!job.due_at || !job.repeat_every_min || job.repeat_every_min <= 0) return null;

  const due = Date.parse(job.due_at);
  const step = job.repeat_every_min * 60000;
  const created = Date.parse(job.created_at);
  if (!Number.isFinite(due) || !Number.isFinite(created)) return null;

  if (events.length === 0 && job.status !== "pending") return null;

  // ช่วงเวลาที่ใบงานอยู่ในสถานะ "รอรับงาน"
  const intervals: [number, number][] = [];
  let start: number | null = created;

  for (const e of events) {
    const t = Date.parse(e.changed_at);
    if (!Number.isFinite(t)) continue;

    if (e.status === "pending") {
      if (start === null) start = t;
    } else if (start !== null) {
      intervals.push([start, t]);
      start = null;
    }
  }

  // ยังรอรับอยู่ตอนนี้
  if (start !== null) intervals.push([start, Date.now()]);

  const maxEnd = Math.max(...intervals.map(([, end]) => end));
  const calls: CallEntry[] = [];

  for (let k = 1; k <= MAX_CALLS; k++) {
    const t = due + (k - 1) * step;
    if (t >= maxEnd) break;
    if (intervals.some(([s, e]) => t >= s && t < e)) {
      calls.push({ k, at: new Date(t).toISOString() });
    }
  }

  return calls;
}

// เวลาของรอบเรียกซ้ำ (ถ้าข้ามวันจากวันที่สั่งงาน แสดงวันที่ด้วย)
export function callTimeLabel(iso: string, createdIso: string): string {
  if (bangkokDateOf(iso) === bangkokDateOf(createdIso)) {
    return `${formatTime(iso)} น.`;
  }
  const d = new Date(iso).toLocaleDateString("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
  });
  return `${d} ${formatTime(iso)} น.`;
}