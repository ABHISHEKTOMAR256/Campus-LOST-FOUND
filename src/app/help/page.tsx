"use client";

import Link from "next/link";

export default function HelpPage() {
  const demos = [
    {
      title: "Demo 1: Complaint-First",
      desc: "Student A logs lost wallet -> Student B uploads found photo -> Gemini matches -> Proof -> Admin OTP -> Security handover.",
    },
    {
      title: "Demo 2: Found-Item-First",
      desc: "Student B logs found item first -> Student A reports lost later -> Gemini detects match -> Claim flow.",
    },
    {
      title: "Demo 3: Unrelated Item",
      desc: "Upload unrelated photo -> Shortlisting & Gemini avoid false match -> Item stays available.",
    },
    {
      title: "Demo 4: Similar Brand & Colour",
      desc: "Two items of same brand/colour -> Gemini flags uncertainty -> Requires extra ownership proof.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8]">
      <header className="bg-white border-b border-slate-200">
        <div className="h-[3px] bg-[#F58220]" />
        <div className="max-w-4xl mx-auto px-5 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src="/lpu-crest.svg" alt="LPU" className="h-7 w-7" />
            <span className="font-bold text-sm text-[#212121]">
              LPU Lost &amp; Found — Guide
            </span>
          </Link>
          <Link
            href="/login"
            className="px-3.5 py-1.5 rounded-md bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F]"
          >
            Sign In
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto w-full p-5 space-y-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h1 className="text-base font-bold text-[#212121]">
            INT335 Live Demo Scenarios
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            All similarity scores run live via Gemini AI. Human verification is required for every handover.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          {demos.map((d) => (
            <div
              key={d.title}
              className="bg-white border border-slate-200 rounded-lg p-4 space-y-1.5"
            >
              <h2 className="text-xs font-bold text-[#F58220]">{d.title}</h2>
              <p className="text-xs text-slate-600 leading-relaxed">{d.desc}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="mt-auto py-3 text-center text-[11px] text-slate-400">
        Academic Project Prototype — Not an Official LPU Service
      </footer>
    </div>
  );
}
