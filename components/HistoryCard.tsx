import { ArrowRight, Megaphone } from "lucide-react";
import ClickableCard from "@/components/ClickableCard";
import LiveTimer from "@/components/LiveTimer";
import RepeatBadge from "@/components/RepeatBadge";
import { StatusBadge, PriorityBadge } from "@/components/badges";
import {
  type Job,
  equipmentLabel,
  formatTime,
  statusTone,
  PROGRESS_STEPS,
} from "@/lib/jobs";
import { callTimeLabel, computeCalls } from "@/lib/repeat-calls";

export type HistoryEvent = {
  status: string;
  changed_at: string;
  by: string | null;
};

const ACCEPTED_STATUSES = ["accepted", "heading", "picked_up", "completed"];
const MAX_CHIPS = 6;

export default function HistoryCard({
  job: j,
  events,
  delay = 0,
}: {
  job: Job;
  events: HistoryEvent[];
  delay?: number;
}) {
  const finished = j.status === "completed" || j.status === "cancelled";
  const cancelled = j.status === "cancelled";

  // เวลาที่งานจบ/ยกเลิก (หาจากประวัติสถานะ)
  const endEvent = [...events]
    .reverse()
    .find((e) => e.status === "completed" || e.status === "cancelled");
  const until = finished ? (endEvent?.changed_at ?? j.completed_at) : null;
  const showTimer = !finished || !!until;

  const stepIdx = PROGRESS_STEPS.indexOf(j.status);

  // ===== เรียกซ้ำ: กี่ครั้ง เวลาเท่าไหร่ =====
  const calls = computeCalls(j, events);
  const callList = calls ?? [];
  // คำนวณเวลาไม่ได้ (เช่น ไม่มีไทม์ไลน์) ใช้จำนวนที่ระบบจดไว้แทน
  const callCount = calls ? calls.length : Number(j.last_call_no ?? 0);
  const everAccepted =
    ACCEPTED_STATUSES.includes(j.status) ||
    events.some((e) => ACCEPTED_STATUSES.includes(e.status));
  const callNote =
    j.status === "pending"
      ? " (ยังรอรับ)"
      : everAccepted
        ? " ก่อนมีคนรับงาน"
        : " ก่อนยกเลิกงาน";
  const shownCalls = callList.slice(0, MAX_CHIPS);
  const moreCalls = callList.length - shownCalls.length;

  return (
    <ClickableCard
      job={j}
      events={events}
      className={`enter ios-card p-4 ${cancelled ? "opacity-75" : ""}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wide text-navy-500">
            {j.job_no}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[17px] font-semibold leading-snug text-navy-900">
            <span className="truncate">
              {j.from_loc?.name ?? j.creator?.full_name ?? "-"}
            </span>
            <ArrowRight size={16} className="shrink-0 text-navy-500" />
            <span className="truncate">{j.to_loc?.name ?? "-"}</span>
          </p>
        </div>
        <PriorityBadge priority={j.priority} />
      </div>

      <p className="mt-1.5 text-xs text-navy-500">
        {equipmentLabel[j.equipment] ?? j.equipment}
        {j.patient_ref ? ` · HN ${j.patient_ref}` : ""}
        {` · สั่งเวลา ${formatTime(j.created_at)} น.`}
      </p>

      {j.assignee?.full_name && (
        <p className="mt-0.5 text-xs text-navy-500">
          พนักงานเปล: {j.assignee.full_name}
        </p>
      )}

      {j.note && (
        <p className="mt-2 rounded-xl bg-navy-900/5 px-3 py-2 text-xs text-navy-700">
          หมายเหตุ: {j.note}
        </p>
      )}

      {!cancelled && (
        <div className="mt-3 flex gap-1" aria-hidden>
          {PROGRESS_STEPS.map((s, i) => (
            <span
              key={s}
              className={`h-1.5 flex-1 rounded-full ${
                i <= stepIdx ? statusTone[s].dot : "bg-navy-900/10"
              }`}
            />
          ))}
        </div>
      )}

      {/* สรุปการเรียกซ้ำ: กี่ครั้ง เวลาเท่าไหร่ (รายละเอียดทั้งหมดอยู่ในแผ่นไทม์ไลน์เมื่อแตะการ์ด) */}
      {callCount > 0 && (
        <div className="mt-3 rounded-2xl bg-rose-50 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
            <Megaphone size={14} className="shrink-0" />
            เรียกซ้ำ {callCount} ครั้ง{callNote}
          </p>

          {shownCalls.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {shownCalls.map((c) => (
                <li
                  key={c.k}
                  className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-rose-700 shadow-sm"
                >
                  ครั้งที่ {c.k} · {callTimeLabel(c.at, j.created_at)}
                </li>
              ))}
              {moreCalls > 0 && (
                <li className="rounded-full bg-white/70 px-2.5 py-1 text-[11px] font-medium text-rose-600">
                  อีก {moreCalls} ครั้ง (แตะการ์ดเพื่อดูทั้งหมด)
                </li>
              )}
            </ul>
          )}
        </div>
      )}

      {/* แถวล่างสุด: สถานะ (ซ้าย) / เวลารวม (ขวา) */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-navy-900/6 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={j.status} />
          {j.status === "pending" && (
            <RepeatBadge dueAt={j.due_at} everyMin={j.repeat_every_min} />
          )}
        </div>
        {showTimer && <LiveTimer since={j.created_at} until={until} />}
      </div>
    </ClickableCard>
  );
}