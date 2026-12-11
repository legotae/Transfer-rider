import { ArrowRight } from "lucide-react";
import JobActionButton from "@/components/JobActionButton";
import JobManageButtons from "@/components/JobManageButtons";
import JobReleaseButton from "@/components/JobReleaseButton";
import LiveTimer from "@/components/LiveTimer";
import ClickableCard from "@/components/ClickableCard";
import RepeatBadge from "@/components/RepeatBadge";
import { StatusBadge, PriorityBadge } from "@/components/badges";
import {
  type Job,
  equipmentLabel,
  formatTime,
  isOverdue,
  nextAction,
  manageAbilities,
  statusTone,
  PROGRESS_STEPS,
} from "@/lib/jobs";

export default function JobCard({
  job: j,
  role,
  userId,
  delay = 0,
}: {
  job: Job;
  role: string | null;
  userId: string | undefined;
  delay?: number;
}) {
  const next = nextAction(j.status);
  const mine = !!userId && j.assigned_to === userId;
  const active = j.status !== "completed" && j.status !== "cancelled";
  const canWork = role === "porter" || role === "admin";
  const showButton =
    canWork && !!next && (j.status === "pending" || mine || role === "admin");
  const manage = manageAbilities(j, role, userId);
  const showManage = manage.edit || manage.cancel || manage.remove;
  const canRelease =
    canWork &&
    (j.status === "accepted" || j.status === "heading") &&
    (mine || role === "admin");

  const overdue = isOverdue(j);
  const done = j.status === "completed";
  const cancelled = j.status === "cancelled";
  const stepIdx = PROGRESS_STEPS.indexOf(j.status);

  const ring = overdue
    ? "ring-2 ring-rose-400/70"
    : mine && active
      ? "ring-2 ring-tiffany-400/70"
      : "";

  return (
    <ClickableCard
      job={j}
      className={`enter ios-card p-4 ${ring} ${cancelled ? "opacity-70" : ""}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {/* แถวบน: เลขใบงาน + ปลายทาง + ความเร่งด่วน */}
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
          {mine ? " (คุณ)" : ""}
        </p>
      )}

      {j.note && (
        <p className="mt-2 rounded-xl bg-navy-900/5 px-3 py-2 text-xs text-navy-700">
          หมายเหตุ: {j.note}
        </p>
      )}

      {/* แถบความคืบหน้า 4 ช่อง สีตามสถานะ */}
      {!cancelled && (
        <div className="mt-3 flex gap-1" aria-hidden>
          {PROGRESS_STEPS.map((s, i) => (
            <span
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= stepIdx ? statusTone[s].dot : "bg-navy-900/10"
                }`}
            />
          ))}
        </div>
      )}

      {showButton && next && (
        <JobActionButton
          jobId={j.id}
          to={next.to}
          label={next.label}
          tone={next.tone}
        />
      )}

      {canRelease && <JobReleaseButton jobId={j.id} jobNo={j.job_no} />}

      {showManage && (
        <JobManageButtons
          jobId={j.id}
          jobNo={j.job_no}
          canEdit={manage.edit}
          canCancel={manage.cancel}
          canDelete={manage.remove}
        />
      )}

      {/* แถวล่างสุด: สถานะ (ซ้าย) / เวลาที่ใช้ (ขวา) */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-navy-900/6 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={j.status} overdue={overdue} />
          {j.status === "pending" && (
            <RepeatBadge dueAt={j.due_at} everyMin={j.repeat_every_min} />
          )}
          {j.status !== "pending" && Number(j.last_call_no ?? 0) > 0 && (
            <span className="rounded-full bg-rose-100 px-2 py-1 text-[10px] font-semibold text-rose-600">
              ถูกเรียกซ้ำ {j.last_call_no} ครั้ง
            </span>
          )}
        </div>
        {!cancelled && (
          <LiveTimer
            since={j.created_at}
            until={done ? j.completed_at : null}
            dueAt={j.status === "pending" ? j.due_at : null}
          />
        )}
      </div>
    </ClickableCard>
  );
}