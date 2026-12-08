"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, CheckCircle2, Loader2 } from "lucide-react";

const ANALYSIS_STEPS = [
  "Uploading photograph...",
  "Identifying item...",
  "Extracting visual characteristics...",
  "Searching active complaints...",
  "Comparing potential matches...",
  "Preparing matching results...",
];

export function GeminiAnalysisOverlay({
  visible,
  mode = "found",
}: {
  visible: boolean;
  mode?: "found" | "lost";
}) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (!visible) {
      setStepIdx(0);
      return;
    }
    const timer = setInterval(() => {
      setStepIdx((prev) =>
        prev < ANALYSIS_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 1100);
    return () => clearInterval(timer);
  }, [visible]);

  const steps =
    mode === "lost"
      ? [
          "Saving lost complaint & generating ID...",
          "Analyzing item description & photos...",
          "Extracting structured characteristics...",
          "Searching found-item inventory...",
          "Comparing potential matches...",
          "Preparing matching results...",
        ]
      : ANALYSIS_STEPS;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-md w-full p-6"
          >
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="h-10 w-10 rounded-lg bg-orange-50 border border-orange-200 flex items-center justify-center">
                <Sparkles className="h-5 w-5 text-[#F58220] animate-pulse" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#212121]">
                  Gemini AI Visual Analysis
                </h3>
                <p className="text-xs text-slate-500">
                  LPU Smart Campus Recovery Engine
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {steps.map((label, idx) => {
                const done = idx < stepIdx;
                const active = idx === stepIdx;
                return (
                  <div
                    key={label}
                    className={`flex items-center gap-3 text-sm transition-opacity ${
                      idx > stepIdx ? "opacity-40" : "opacity-100"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : active ? (
                      <Loader2 className="h-4 w-4 text-[#F58220] animate-spin shrink-0" />
                    ) : (
                      <div className="h-4 w-4 rounded-full border border-slate-300 shrink-0" />
                    )}
                    <span
                      className={
                        active
                          ? "font-medium text-[#212121]"
                          : done
                          ? "text-slate-600"
                          : "text-slate-400"
                      }
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-[#F58220]"
                initial={{ width: "10%" }}
                animate={{
                  width: `${Math.round(((stepIdx + 1) / steps.length) * 100)}%`,
                }}
                transition={{ duration: 0.4 }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
