"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  PlugZap,
  XCircle,
} from "lucide-react";
import type { ConnectionTestResult } from "@/types";

interface ApiKeyFieldProps {
  id: string;
  label: string;
  badge?: string;
  badgeTone?: "rose" | "emerald" | "slate" | "amber";
  helperText?: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  provider: string;
  extraPayload?: Record<string, string>;
  testLabel?: string;
}

const BADGE_CLASS: Record<NonNullable<ApiKeyFieldProps["badgeTone"]>, string> = {
  rose: "bg-rose-100 text-rose-700",
  emerald: "bg-emerald-100 text-emerald-700",
  amber: "bg-amber-100 text-amber-800",
  slate: "bg-slate-100 text-slate-600",
};

export function ApiKeyField({
  id,
  label,
  badge,
  badgeTone = "slate",
  helperText,
  placeholder,
  value,
  onChange,
  provider,
  extraPayload,
  testLabel = "Test Koneksi",
}: ApiKeyFieldProps) {
  const [visible, setVisible] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<ConnectionTestResult | null>(null);

  async function handleTest() {
    if (!value.trim()) {
      setResult({
        ok: false,
        provider,
        status: "missing",
        message: "Isi API Key / Token terlebih dahulu.",
      });
      return;
    }

    setTesting(true);
    setResult(null);
    try {
      const res = await fetch("/api/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: value.trim(),
          ...extraPayload,
        }),
      });
      const data = (await res.json()) as ConnectionTestResult;
      setResult(data);
    } catch {
      setResult({
        ok: false,
        provider,
        status: "error",
        message: "Gagal menghubungi server tes koneksi.",
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-slate-800">
          {label}
        </label>
        {badge && (
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${BADGE_CLASS[badgeTone]}`}
          >
            {badge}
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <input
            id={id}
            type={visible ? "text" : "password"}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              if (result) setResult(null);
            }}
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500 focus:bg-white transition"
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Sembunyikan key" : "Tampilkan key"}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            {visible ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={handleTest}
          disabled={testing}
          className="h-11 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.98] disabled:opacity-60 text-xs font-semibold text-slate-700 flex items-center gap-1.5 shrink-0 transition cursor-pointer"
        >
          {testing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
          ) : (
            <PlugZap className="w-3.5 h-3.5 text-rose-600" />
          )}
          <span className="hidden xs:inline sm:inline">{testLabel}</span>
          <span className="sm:hidden">Test</span>
        </button>
      </div>

      {helperText && (
        <p className="text-[11px] text-slate-500 leading-snug">{helperText}</p>
      )}

      {result && (
        <div
          className={`flex items-start gap-1.5 text-[11px] font-medium px-3 py-2 rounded-xl border ${
            result.ok
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-700 border-rose-200"
          }`}
        >
          {result.ok ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
          )}
          <span>
            {result.message}
            {result.latencyMs ? ` (${result.latencyMs}ms)` : ""}
          </span>
        </div>
      )}
    </div>
  );
}
