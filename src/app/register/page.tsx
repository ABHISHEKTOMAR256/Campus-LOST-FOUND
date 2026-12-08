"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export default function RegisterPage() {
  const router = useRouter();
  const { registerStudent, firebaseConfigured } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [department, setDepartment] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await registerStudent({
        name,
        registrationNumber,
        department,
        email,
        password,
      });
      showToast({ type: "success", title: "Account Created" });
      router.push("/dashboard");
    } catch (err) {
      showToast({
        type: "error",
        title: "Registration Failed",
        message: err instanceof Error ? err.message : "Could not register.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F6F8] p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-8 space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src="/lpu-crest.svg" alt="LPU" className="h-7 w-7" />
            <span className="font-bold text-sm text-[#212121]">
              LPU Lost &amp; Found
            </span>
          </Link>
          <Link href="/login" className="text-xs text-[#F58220] font-medium hover:underline">
            Sign In
          </Link>
        </div>

        <div>
          <h1 className="text-xl font-bold text-[#212121]">Create account</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Prototype student registration (never use real UMS passwords)
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#212121] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#212121] mb-1">
                Reg. Number
              </label>
              <input
                type="text"
                required
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                placeholder="12304567"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#212121] mb-1">
              Department
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="B.Tech CSE"
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#212121] mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#212121] mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 characters"
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !firebaseConfigured}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-md bg-[#F58220] text-white text-sm font-semibold hover:bg-[#D96B0F] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Creating..." : "Register"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="text-[11px] text-center text-slate-400">
          Academic Project Prototype — Not an Official LPU Service
        </p>
      </div>
    </div>
  );
}
