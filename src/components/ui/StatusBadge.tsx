import { STATUS_BADGE_STYLES } from "@/lib/constants/lpu";

export function StatusBadge({ status }: { status: string }) {
  const style =
    STATUS_BADGE_STYLES[status] ||
    "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${style}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}
