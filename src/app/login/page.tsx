"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

const DEMO_USERS = [
  {
    label: "Student A (Owner)",
    email: "student.owner@lpu-demo.edu.in",
    password: "DemoOwner@2026!",
  },
  {
    label: "Student B (Finder)",
    email: "student.finder@lpu-demo.edu.in",
    password: "DemoFinder@2026!",
  },
  {
    label: "Admin",
    email: "admin.portal@lpu-demo.edu.in",
    password: "DemoAdmin@2026!",
  },
  {
    label: "Security",
    email: "security.desk@lpu-demo.edu.in",
    password: "DemoSecurity@2026!",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { loginWithEmail, firebaseConfigured } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (targetEmail: string, targetPass: string) => {
    setSubmitting(true);
    try {
      const profile = await loginWithEmail(targetEmail, targetPass);
      showToast({
        type: "success",
        title: `Welcome, ${profile.name.split(" ")[0]}`,
      });
      if (profile.role === "admin") router.push("/admin/dashboard");
      else if (profile.role === "security") router.push("/security/dashboard");
      else router.push("/dashboard");
    } catch (err) {
      showToast({
        type: "error",
        title: "Sign In Failed",
        message:
          err instanceof Error ? err.message : "Check your email and password.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F6F8] p-4">
      <div className="max-w-4xl w-full bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden grid md:grid-cols-12">
        {/* Left Clean Brand Panel (LPU Live inspired, Light Theme) */}
        <div className="md:col-span-6 bg-[#FFF7F0] border-b md:border-b-0 md:border-r border-orange-100 p-8 flex flex-col justify-between min-h-[300px]">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/lpu-crest.svg" alt="LPU" className="h-8 w-8" />
            <span className="font-bold text-sm tracking-wide text-[#212121]">
              LPU LOST &amp; FOUND
            </span>
          </Link>

          <div className="py-8 text-center space-y-4">
            {/* Minimal Vector Illustration */}
            <svg
              viewBox="0 0 220 140"
              className="w-48 mx-auto"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect x="46" y="34" width="128" height="82" rx="10" fill="#FFFFFF" stroke="#F58220" strokeWidth="2.5" />
              <path d="M46 44L110 82L174 44" stroke="#F58220" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="168" cy="36" r="14" fill="#F58220" />
              <path d="M162 36L166 40L174 32" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="68" y="20" width="84" height="24" rx="4" fill="#FFF" stroke="#CBD5E1" strokeWidth="1.5" />
              <line x1="78" y1="30" x2="142" y2="30" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <div>
              <p className="text-sm font-semibold text-[#212121]">
                Lost on a 600-Acre Campus
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                AI campus recovery &amp; verification.
              </p>
            </div>
          </div>

          <p className="text-[11px] text-slate-400">
            Academic Project Prototype — Not an Official LPU Service
          </p>
        </div>

        {/* Right Clean Sign-In Panel (No Cloudflare, Zero Clutter) */}
        <div className="md:col-span-6 p-8 sm:p-10 flex flex-col justify-center space-y-6">
          <div>
            <h1 className="text-xl font-bold text-[#212121]">Welcome back</h1>
            <p className="text-xs text-slate-500 mt-1">
              Sign in to continue (do not use real UMS passwords)
            </p>
          </div>

          {!firebaseConfigured && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              Configure Firebase env variables in `.env.local` to sign in.
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin(email, password);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-[#212121] mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full px-3.5 py-2.5 rounded-md border border-slate-300 text-sm text-[#212121] focus:outline-none focus:border-[#F58220]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#212121] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-md border border-slate-300 text-sm text-[#212121] focus:outline-none focus:border-[#F58220]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Toggle password"
                >
                  {showPass ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !firebaseConfigured}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-md bg-[#F58220] text-white text-sm font-semibold hover:bg-[#D96B0F] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Signing in..." : "Sign In"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <Link href="/register" className="text-[#F58220] font-medium hover:underline">
                Create account
              </Link>
              <button
                type="button"
                onClick={() => setShowDemo((d) => !d)}
                className="text-slate-500 hover:text-[#F58220] font-medium cursor-pointer"
              >
                {showDemo ? "Hide demo accounts" : "Demo quick sign-in"}
              </button>
            </div>

            {showDemo && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                {DEMO_USERS.map((u) => (
                  <button
                    key={u.email}
                    type="button"
                    disabled={submitting || !firebaseConfigured}
                    onClick={() => {
                      setEmail(u.email);
                      setPassword(u.password);
                      handleLogin(u.email, u.password);
                    }}
                    className="px-2.5 py-2 rounded-md border border-slate-200 bg-[#F5F6F8] hover:border-[#F58220] text-[11px] font-medium text-[#212121] text-left cursor-pointer"
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
