"use client";

import {
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import JobDetailSheet from "@/components/JobDetailSheet";
import type { HistoryEvent } from "@/components/HistoryCard";
import type { Job } from "@/lib/jobs";

// องค์ประกอบที่กดแล้วทำงานของตัวเอง (ปุ่มรับงาน ลิงก์แก้ไข ฯลฯ) ไม่เปิดแผ่นรายละเอียด
const INTERACTIVE = "a, button, input, select, textarea, summary, label, [data-no-sheet]";

// ห่อการ์ดใบงาน: แตะที่การ์ดแล้วเปิดแผ่นรายละเอียด + ไทม์ไลน์
export default function ClickableCard({
  job,
  events,
  className = "",
  style,
  children,
}: {
  job: Job;
  events?: HistoryEvent[]; // ถ้ามีไทม์ไลน์อยู่แล้ว (หน้าประวัติ) ส่งมาได้ ไม่ต้องโหลดซ้ำ
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  function onClick(e: MouseEvent<HTMLLIElement>) {
    // การคลิกที่มาจากตัวแผ่น (ถูกวางไว้นอกการ์ด) ไม่นับ
    if (!e.currentTarget.contains(e.target as Node)) return;
    if ((e.target as HTMLElement).closest(INTERACTIVE)) return;
    // กำลังลากคลุมข้อความ ไม่เปิดแผ่น
    if (window.getSelection()?.toString()) return;
    setOpen(true);
  }

  function onKeyDown(e: KeyboardEvent<HTMLLIElement>) {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen(true);
    }
  }

  return (
    <li
      className={`card-press cursor-pointer ${className}`}
      style={style}
      tabIndex={0}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      {children}
      {open && (
        <JobDetailSheet job={job} events={events} onClose={() => setOpen(false)} />
      )}
    </li>
  );
}