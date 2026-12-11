"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, Megaphone, X } from "lucide-react";
import BottomSheet from "@/components/BottomSheet";
import LiveTimer from "@/components/LiveTimer";
import RepeatBadge from "@/components/RepeatBadge";
import { StatusBadge, PriorityBadge } from "@/components/badges";
import type { HistoryEvent } from "@/components/HistoryCard";
import { createClient } from "@/lib/supabase/client";
import {
  type Job,
  equipmentLabel,
  formatTime,
  isOverdue,
  statusTone,
} from "@/lib/jobs";
import { formatDuration } from "@/lib/dates";
import { callTimeLabel, computeCalls } from "@/lib/repeat-calls";
import { computeDurations } from "@/lib/job-timeline";

const timelineLabel: Record<string, string> = {
  pending: "ส่งงาน",
  accepted: "รับงาน",
  heading: "ออกเดินทางไปรับผู้ป่วย",
  picked_up: "รับผู้ป่วยแล้ว",
  completed: "ส่งผู้ป่วยเสร็จ (จบงาน)",
  cancelled: "ยกเลิกงาน",
};

const MAX_CALL_CHIPS = 12;

type TimelineItem =
  | { kind: "event"; e: HistoryEvent; i: number; t: number }
  | { kind: "call"; k: number; at: string; t: number };

type EventRow = {
  status: string;
  changed_at: string;
  changer: { full_name: string } | null;
};

// ลำดับการแสดงทีละชิ้น (ใช้กับอนิเมชันไล่เข้ามา)
const sty = (i: number) => ({ "--i": i }) as CSSProperties;

function fmtDateTime(iso: string): string {
  return `${new Date(iso).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })} น.`;
}

// โหลดไทม์ไลน์ของใบงาน (ใช้เมื่อหน้านั้นยังไม่มีข้อมูลไทม์ไลน์ เช่น หน้าแรก)
async function fetchEvents(jobId: string): Promise<HistoryEvent[] | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("job_status_history")
    .select("status, changed_at, changer:profiles!changed_by(full_name)")
    .eq("job_id", jobId)
    .order("changed_at", { ascending: true });

  if (error || !data) return null;

  return (data as unknown as EventRow[]).map((r) => ({
    status: r.status,
    changed_at: r.changed_at,
    by: r.changer?.full_name ?? null,
  }));
}

function Section({
  title,
  i,
  children,
}: {
  title: string;
  i: number;
  children: ReactNode;
}) {
  return (
    <section className="sheet-item" style={sty(i)}>
      <h4 className="mb-1.5 px-1 text-xs font-semibold text-navy-500">{title}</h4>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-2.5 text-sm">
      <span className="shrink-0 text-navy-500">{label}</span>
      <span className="min-w-0 wrap-break-word text-right font-medium text-navy-900">
        {value}
      </span>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/60 px-3 py-2.5 text-center">
      <p className="text-[11px] text-navy-500">{label}</p>
      <p className="mt-0.5 text-base font-bold tabular-nums text-navy-900">{value}</p>
    </div>
  );
}

export default function JobDetailSheet({
  job: j,
  events: initialEvents,
  onClose,
}: {
  job: Job;
  events?: HistoryEvent[];
  onClose: () => void;
}) {
  // undefined = กำลังโหลด / null = โหลดไม่สำเร็จ
  const [fetched, setFetched] = useState<HistoryEvent[] | null | undefined>(undefined);

  useEffect(() => {
    if (initialEvents) return;
    let cancelled = false;
    fetchEvents(j.id).then((r) => {
      if (!cancelled) setFetched(r);
    });
    return () => {
      cancelled = true;
    };
  }, [j.id, initialEvents]);

  const events = initialEvents ?? fetched ?? null;
  const loading = !initialEvents && fetched === undefined;
  const failed = !initialEvents && fetched === null;

  const finished = j.status === "completed" || j.status === "cancelled";
  const overdue = isOverdue(j);

  const dur = events ? computeDurations(j, events) : null;
  const calls = events ? computeCalls(j, events) : null;
  const callList = calls ?? [];

  const until = finished ? (dur?.endAt ?? j.completed_at) : null;
  const showTimer = !finished || !!until;

  const from = j.from_loc?.name ?? j.creator?.full_name ?? "-";
  const to = j.to_loc?.name ?? "-";
  const fmt = (v: number | null | undefined) =>
    v === null || v === undefined ? "-" : formatDuration(v);

  // ไทม์ไลน์ = เหตุการณ์สถานะ + รอบเรียกซ้ำ เรียงตามเวลา
  const items: TimelineItem[] = events
    ? [
        ...events.map(
          (e, i): TimelineItem => ({ kind: "event", e, i, t: Date.parse(e.changed_at) })
        ),
        ...callList.map(
          (c): TimelineItem => ({ kind: "call", k: c.k, at: c.at, t: Date.parse(c.at) })
        ),
      ].sort(
        (a, b) => a.t - b.t || (a.kind === b.kind ? 0 : a.kind === "event" ? -1 : 1)
      )
    : [];

  return (
    <BottomSheet variant="glass" label={`รายละเอียดใบงาน ${j.job_no}`} onClose={onClose}>
      {(close) => (
        <div className="space-y-4 pb-2">
          {/* หัวข้อ */}
          <div
            className="sheet-item flex items-start justify-between gap-3"
            style={sty(0)}
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-navy-500">
                {j.job_no}
              </p>
              <h3 className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[22px] font-bold leading-tight text-navy-900">
                <span>{from}</span>
                <ArrowRight size={20} className="shrink-0 text-navy-500" />
                <span>{to}</span>
              </h3>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="ปิด"
              className="ios-press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/70 text-navy-700 shadow-sm ring-1 ring-white/80"
            >
              <X size={18} />
            </button>
          </div>

          {/* ป้ายสถานะ */}
          <div className="sheet-item flex flex-wrap items-center gap-2" style={sty(1)}>
            <PriorityBadge priority={j.priority} />
            <StatusBadge status={j.status} overdue={overdue} />
            {j.status === "pending" && (
              <RepeatBadge dueAt={j.due_at} everyMin={j.repeat_every_min} />
            )}
          </div>

          {/* เวลารวม */}
          {showTimer && (
            <div
              className="sheet-item glass-inset flex items-center justify-between px-4 py-3"
              style={sty(2)}
            >
              <span className="text-sm text-navy-500">
                {finished ? "ใช้เวลาทั้งหมด" : "เวลาตั้งแต่สั่งงาน"}
              </span>
              <LiveTimer since={j.created_at} until={until} size="lg" />
            </div>
          )}

          {/* รายละเอียดงาน */}
          <Section title="รายละเอียดงาน" i={3}>
            <div className="glass-inset divide-y divide-navy-900/8">
              <Row label="หน่วยที่ส่ง" value={from} />
              <Row label="ปลายทาง" value={to} />
              <Row
                label="อุปกรณ์"
                value={equipmentLabel[j.equipment] ?? j.equipment}
              />
              {j.patient_ref && <Row label="HN" value={j.patient_ref} />}
              {j.creator?.full_name && (
                <Row label="ผู้ส่งงาน" value={j.creator.full_name} />
              )}
              {j.assignee?.full_name && (
                <Row label="พนักงานเปล" value={j.assignee.full_name} />
              )}
              <Row label="ส่งงานเมื่อ" value={fmtDateTime(j.created_at)} />
              {j.due_at && (
                <Row
                  label="ต้องมีคนรับภายใน"
                  value={
                    <span className={overdue ? "text-rose-600" : undefined}>
                      {formatTime(j.due_at)} น.
                      {overdue ? " (เกินเวลาแล้ว)" : ""}
                    </span>
                  }
                />
              )}
              {j.note && <Row label="หมายเหตุ" value={j.note} />}
            </div>
          </Section>

          {/* ระยะเวลาแต่ละช่วง */}
          <Section title="ระยะเวลาแต่ละช่วง" i={4}>
            {loading ? (
              <div className="glass-inset space-y-2.5 p-4">
                <div className="skeleton h-4 w-2/3 rounded-full" />
                <div className="skeleton h-4 w-1/2 rounded-full" />
              </div>
            ) : (
              <div className="glass-inset grid grid-cols-2 gap-2 p-3">
                <Stat label="รอรับงาน" value={fmt(dur?.waitMs)} />
                <Stat label="ไปรับผู้ป่วย" value={fmt(dur?.toPatientMs)} />
                <Stat label="ส่งผู้ป่วย" value={fmt(dur?.deliverMs)} />
                <Stat label="รวมทั้งงาน" value={fmt(dur?.totalMs)} />
              </div>
            )}
          </Section>

          {/* เรียกซ้ำ */}
          {callList.length > 0 && (
            <Section title={`เรียกซ้ำ ${callList.length} ครั้ง`} i={5}>
              <div className="glass-inset p-3">
                <ul className="flex flex-wrap gap-1.5">
                  {callList.slice(0, MAX_CALL_CHIPS).map((c) => (
                    <li
                      key={c.k}
                      className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-rose-700 shadow-sm"
                    >
                      <Megaphone size={11} />
                      ครั้งที่ {c.k} · {callTimeLabel(c.at, j.created_at)}
                    </li>
                  ))}
                  {callList.length > MAX_CALL_CHIPS && (
                    <li className="rounded-full bg-white/70 px-2.5 py-1 text-[11px] font-medium text-rose-600">
                      อีก {callList.length - MAX_CALL_CHIPS} ครั้ง (ดูในไทม์ไลน์)
                    </li>
                  )}
                </ul>
              </div>
            </Section>
          )}

          {/* ไทม์ไลน์ */}
          <Section title="ไทม์ไลน์" i={6}>
            <div className="glass-inset px-4 py-4">
              {loading ? (
                <div className="space-y-3">
                  <div className="skeleton h-4 w-1/2 rounded-full" />
                  <div className="skeleton h-4 w-2/3 rounded-full" />
                  <div className="skeleton h-4 w-1/3 rounded-full" />
                </div>
              ) : failed ? (
                <p className="text-sm text-rose-600">โหลดไทม์ไลน์ไม่สำเร็จ</p>
              ) : items.length === 0 ? (
                <p className="text-sm text-navy-500">ไม่มีบันทึกไทม์ไลน์</p>
              ) : (
                <ol className="relative space-y-4 pl-6">
                  <span
                    aria-hidden
                    className="tl-line absolute bottom-2 left-1.75 top-2 w-0.5 rounded-full bg-linear-to-b from-tiffany-400/70 to-navy-900/10"
                  />
                  {items.map((item, idx) => {
                    if (item.kind === "call") {
                      const waited = item.t - Date.parse(j.created_at);
                      return (
                        <li
                          key={`call-${item.k}`}
                          className="sheet-item relative"
                          style={sty(idx + 6)}
                        >
                          <span
                            className="tl-dot absolute -left-6 top-0.5 h-4 w-4 rounded-full bg-rose-500 ring-4 ring-white/80"
                            style={sty(idx)}
                          />
                          <p className="flex items-center gap-1 text-sm font-semibold text-rose-600">
                            <Megaphone size={13} />
                            เรียกซ้ำครั้งที่ {item.k}
                          </p>
                          <p className="text-xs text-navy-500">
                            {callTimeLabel(item.at, j.created_at)}
                            {waited > 0 ? ` · รอมาแล้ว ${formatDuration(waited)}` : ""}
                          </p>
                        </li>
                      );
                    }

                    const { e, i } = item;
                    const gap =
                      i > 0 && events
                        ? Date.parse(e.changed_at) -
                          Date.parse(events[i - 1].changed_at)
                        : null;
                    return (
                      <li
                        key={`${e.status}-${e.changed_at}`}
                        className="sheet-item relative"
                        style={sty(idx + 6)}
                      >
                        <span
                          className={`tl-dot absolute -left-6 top-0.5 h-4 w-4 rounded-full ring-4 ring-white/80 ${
                            (statusTone[e.status] ?? statusTone.pending).dot
                          }`}
                          style={sty(idx)}
                        />
                        <p className="text-sm font-semibold text-navy-900">
                          {e.status === "pending" && i > 0
                            ? "ปล่อยงานคืน (พนักงานยกเลิกรับงาน)"
                            : (timelineLabel[e.status] ?? e.status)}
                        </p>
                        <p className="text-xs text-navy-500">
                          {formatTime(e.changed_at)} น.
                          {e.by ? ` · โดย ${e.by}` : ""}
                          {gap !== null && gap >= 0 ? ` · +${formatDuration(gap)}` : ""}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </Section>
        </div>
      )}
    </BottomSheet>
  );
}