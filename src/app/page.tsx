"use client";

import Link from "next/link";
import { ArrowRight, Search, UploadCloud, ClipboardList } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function HomePage() {
  const { profile } = useAuth();

  const portalHref =
    profile?.role === "admin"
      ? "/admin/dashboard"
      : profile?.role === "security"
      ? "/security/dashboard"
      : "/dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8]">
      {/* Minimal Top Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="h-[3px] bg-[#F58220]" />
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/lpu-crest.svg" alt="LPU" className="h-8 w-8" />
            <span className="font-bold text-sm text-[#212121]">
              LPU Lost &amp; Found
            </span>
          </div>

          <div className="flex items-center gap-2">
            {profile ? (
              <Link
                href={portalHref}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F]"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-[#212121] hover:border-[#F58220]"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="px-3.5 py-1.5 rounded-md bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F]"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Clean Minimal Center Stage */}
      <main className="flex-1 flex items-center justify-center p-5">
        <div className="max-w-2xl w-full bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center space-y-6 shadow-2xs">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#212121] tracking-tight">
              Lost on a 600-Acre Campus
            </h1>
            <p className="text-sm text-slate-500">
              AI-powered campus recovery for Lovely Professional University.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 pt-2">
            <Link
              href={profile ? "/report-lost" : "/login"}
              className="flex flex-col items-center gap-2 p-4 rounded-lg bg-[#F58220] text-white hover:bg-[#D96B0F] transition-colors"
            >
              <ClipboardList className="h-5 w-5" />
              <span className="text-xs font-semibold">Report Lost</span>
            </Link>

            <Link
              href={profile ? "/report-found" : "/login"}
              className="flex flex-col items-center gap-2 p-4 rounded-lg border border-slate-200 bg-white text-[#212121] hover:border-[#F58220] transition-colors"
            >
              <UploadCloud className="h-5 w-5 text-[#F58220]" />
              <span className="text-xs font-semibold">Report Found</span>
            </Link>

            <Link
              href={profile ? "/found-items" : "/login"}
              className="flex flex-col items-center gap-2 p-4 rounded-lg border border-slate-200 bg-white text-[#212121] hover:border-[#F58220] transition-colors"
            >
              <Search className="h-5 w-5 text-[#F58220]" />
              <span className="text-xs font-semibold">Search Found</span>
            </Link>
          </div>

          <div className="pt-2 flex items-center justify-center gap-4 text-xs text-slate-400">
            <Link href="/login" className="hover:text-[#F58220]">
              Demo Sign-In
            </Link>
            <span>•</span>
            <Link href="/help" className="hover:text-[#F58220]">
              Demo Guide
            </Link>
          </div>
        </div>
      </main>

      <footer className="py-3 text-center text-[11px] text-slate-400">
        Academic Project Prototype — Not an Official LPU Service • INT335
      </footer>
    </div>
  );
}
