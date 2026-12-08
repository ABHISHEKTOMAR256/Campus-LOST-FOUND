import { CheckCircle2, Clock } from "lucide-react";
import { COMPLAINT_STATUS_INSTRUCTIONS } from "@/lib/constants/lpu";
import type { TimelineEvent } from "@/types/domain";

export function VerticalTimeline({ events }: { events: TimelineEvent[] }) {
  if (!events || events.length === 0) {
    return (
      <p className="text-sm text-slate-500">No tracking events recorded yet.</p>
    );
  }

  return (
    <ol className="relative border-l-2 border-orange-200 ml-3 space-y-6">
      {events.map((ev, index) => {
        const isLatest = index === events.length - 1;
        const instruction = COMPLAINT_STATUS_INSTRUCTIONS[ev.status] || "";
        return (
          <li key={`${ev.status}-${index}`} className="ml-6 relative">
            <span
              className={`absolute -left-[33px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full ring-4 ring-white ${
                isLatest
                  ? "bg-[#F58220] text-white"
                  : "bg-emerald-600 text-white"
              }`}
            >
              {isLatest ? (
                <Clock className="h-3 w-3" />
              ) : (
                <CheckCircle2 className="h-3 w-3" />
              )}
            </span>
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#212121]">
                  {ev.status}
                </span>
                <span className="text-xs text-slate-500">
                  {new Date(ev.timestamp).toLocaleString()}
                </span>
              </div>
              <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                {ev.note}
              </p>
              {instruction && (
                <p className="text-[11px] text-slate-500 mt-1.5 bg-[#F5F6F8] px-2.5 py-1.5 rounded border border-slate-100">
                  {instruction}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
