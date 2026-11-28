"use client";

import { useState, type FormEvent } from "react";
import { Lock, Mail, Radar, Sparkles, ArrowRight, Eye, EyeOff } from "lucide-react";
import type { UserSession } from "@/types";

interface LoginScreenProps {
  onLogin: (session: UserSession) => void;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Masukkan alamat email yang valid.");
      return;
    }
    if (password.trim().length < 4) {
      setError("Password minimal 4 karakter.");
      return;
    }

    const displayName = cleanEmail.split("@")[0].replace(/[._-]+/g, " ");
    const formattedName =
      displayName.charAt(0).toUpperCase() + displayName.slice(1);

    onLogin({
      email: cleanEmail,
      name: formattedName,
      isDemo: false,
      loggedInAt: new Date().toISOString(),
    });
  }

  function handleDemoLogin() {
    onLogin({
      email: "demo@affistyle.id",
      name: "Demo Affiliator",
      isDemo: true,
      loggedInAt: new Date().toISOString(),
    });
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-gradient-to-b from-rose-50 via-slate-50 to-slate-100 px-4 py-8">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-rose-950/5 border border-slate-200/80 overflow-hidden">
        {/* Header Hero */}
        <div className="bg-gradient-to-br from-rose-600 via-rose-600 to-pink-600 px-6 pt-8 pb-7 text-white relative overflow-hidden">
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 blur-xl" />
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center shadow-inner">
              <Radar className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" /> Web PWA Android
              </span>
              <h1 className="text-xl font-bold tracking-tight mt-0.5">
                AffiStyle Radar
              </h1>
            </div>
          </div>
          <p className="text-sm text-rose-100 leading-relaxed">
            Radar produk fashion wanita non-LIVE, top kreator AI, analisa mandiri,
            hingga produksi video AI Lab dalam satu aplikasi.
          </p>
        </div>

        {/* Form */}
        <div className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Email Akun
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="nama@email.com"
                  className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Minimal 4 karakter"
                  className="w-full h-12 pl-10 pr-11 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500 focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md shadow-rose-600/20 transition cursor-pointer"
            >
              Masuk ke AffiStyle Radar
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-slate-400 font-medium">
                atau uji cepat
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            className="w-full h-12 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100/70 active:scale-[0.99] text-rose-700 text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Masuk Mode Demo Cepat
          </button>

          <p className="text-[11px] text-slate-400 text-center mt-5 leading-relaxed">
            Sesi &amp; seluruh API Key disimpan lokal di perangkat Anda
            (LocalStorage + IndexedDB). Dapat di-install ke layar utama Android.
          </p>
        </div>
      </div>
    </div>
  );
}
