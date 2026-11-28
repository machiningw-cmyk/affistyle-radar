"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Loader2,
  Send,
  Sparkles,
  Video,
  XCircle,
} from "lucide-react";
import type {
  ApiSettings,
  SceneMode,
  StudioScriptResult,
  VideoEngine,
  VideoRenderResult,
} from "@/types";

interface StudioStep4OutputProps {
  settings: ApiSettings;
  productName: string;
  sceneMode: SceneMode;
  scriptResult: StudioScriptResult;
  keyframeDataUrl: string;
}

const FLOW_GUIDE_STEPS = [
  "Buka Google Flow Pro & pilih menu Frames to Video / Start Frame.",
  "Unggah Foto Keyframe 9:16 yang sudah diunduh dari tombol di atas.",
  "Tempel Prompt Gerakan 9:16 (Bahasa Inggris) ke kolom prompt.",
  "Pilih rasio aspek 9:16 (Portrait) agar pas untuk TikTok Shop.",
  "Klik Generate, lalu gabungkan video hasil render dengan Skrip Voiceover.",
];

export function StudioStep4Output({
  settings,
  productName,
  sceneMode,
  scriptResult,
  keyframeDataUrl,
}: StudioStep4OutputProps) {
  const [selectedOption, setSelectedOption] = useState<VideoEngine>(
    settings.defaultVideoEngine
  );
  const [rendering, setRendering] = useState(false);
  const [renderResult, setRenderResult] = useState<VideoRenderResult | null>(null);
  const [copiedField, setCopiedField] = useState<"prompt" | "script" | null>(null);
  const [sendingTg, setSendingTg] = useState(false);
  const [tgResult, setTgResult] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  function handleDownloadKeyframe() {
    const a = document.createElement("a");
    a.href = keyframeDataUrl;
    a.download = `affistyle-keyframe-mode-${sceneMode}.jpg`;
    a.click();
  }

  async function handleCopy(field: "prompt" | "script", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleRenderVideo(engine: "fal" | "veo") {
    setRendering(true);
    setRenderResult(null);
    try {
      const res = await fetch("/api/studio/video", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(settings.falKey ? { "x-fal-key": settings.falKey } : {}),
          ...(settings.veoKey ? { "x-veo-key": settings.veoKey } : {}),
        },
        body: JSON.stringify({
          engine,
          falModel: settings.falModel,
          keyframeDataUrl,
          motionPromptEn: scriptResult.flowMotionPromptEn,
        }),
      });
      const data = (await res.json()) as VideoRenderResult;
      setRenderResult(data);
    } catch {
      setRenderResult({
        ok: false,
        engine,
        modelLabel: engine === "fal" ? "fal.ai" : "Google Veo API",
        status: "simulated",
        message: "Gagal menghubungi endpoint render video.",
      });
    } finally {
      setRendering(false);
    }
  }

  async function handleSendTelegram(videoUrl?: string) {
    setSendingTg(true);
    setTgResult(null);
    try {
      const res = await fetch("/api/telegram/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken: settings.telegramBotToken,
          chatId: settings.telegramChatId,
          productName,
          sceneMode,
          lockedHook: scriptResult.lockedHook,
          fullVoiceover: scriptResult.fullVoiceover,
          flowMotionPromptEn: scriptResult.flowMotionPromptEn,
          keyframeDataUrl,
          videoUrl,
        }),
      });
      const data = (await res.json()) as { ok: boolean; message: string };
      setTgResult(data);
    } catch {
      setTgResult({
        ok: false,
        message: "Gagal menghubungi server pengirim Telegram.",
      });
    } finally {
      setSendingTg(false);
    }
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
            4
          </span>
          <h3 className="text-sm font-bold text-slate-900">
            Pilih Output Video &amp; Kirim Telegram
          </h3>
        </div>
      </div>

      {/* 3 Option Tabs */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => {
            setSelectedOption("fal");
            setRenderResult(null);
          }}
          className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
            selectedOption === "fal"
              ? "bg-rose-600 text-white border-rose-600 shadow-sm"
              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
          }`}
        >
          <p className="text-[10px] font-bold uppercase opacity-80">Opsi 1</p>
          <p className="text-xs font-bold mt-0.5">fal.ai MP4</p>
          <p className="text-[10px] opacity-85 line-clamp-1">Kling / MiniMax</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedOption("veo");
            setRenderResult(null);
          }}
          className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
            selectedOption === "veo"
              ? "bg-rose-600 text-white border-rose-600 shadow-sm"
              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
          }`}
        >
          <p className="text-[10px] font-bold uppercase opacity-80">Opsi 2</p>
          <p className="text-xs font-bold mt-0.5">Veo API</p>
          <p className="text-[10px] opacity-85 line-clamp-1">Google Resmi</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedOption("flow_pro");
            setRenderResult(null);
          }}
          className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
            selectedOption === "flow_pro"
              ? "bg-rose-600 text-white border-rose-600 shadow-sm"
              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
          }`}
        >
          <p className="text-[10px] font-bold uppercase opacity-80">Opsi 3</p>
          <p className="text-xs font-bold mt-0.5">Flow Pro</p>
          <p className="text-[10px] opacity-85 line-clamp-1">Hemat Kredit</p>
        </button>
      </div>

      {/* Opsi 1: fal.ai & Opsi 2: Veo API */}
      {(selectedOption === "fal" || selectedOption === "veo") && (
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-slate-900">
                {selectedOption === "fal"
                  ? `Render Otomatis via fal.ai (${settings.falModel === "minimax-h3-max" ? "MiniMax H3 Max" : "Kling AI Avatar v2"})`
                  : "Render Otomatis via Google Veo API Resmi"}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Mengirim Foto Keyframe 9:16 + Prompt Gerakan untuk menghasilkan video
                MP4 langsung di aplikasi.
              </p>
            </div>
            <Film className="w-5 h-5 text-rose-600 shrink-0" />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={rendering}
              onClick={() => handleRenderVideo(selectedOption)}
              className="flex-1 min-w-[160px] h-11 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              {rendering ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Video className="w-4 h-4" />
              )}
              {rendering
                ? "Merender Video MP4..."
                : selectedOption === "fal"
                  ? "Render MP4 via fal.ai"
                  : "Render MP4 via Veo API"}
            </button>

            <button
              type="button"
              disabled={sendingTg}
              onClick={() => handleSendTelegram(renderResult?.videoUrl)}
              className="h-11 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center gap-1.5 transition cursor-pointer"
            >
              {sendingTg ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
              ) : (
                <Send className="w-3.5 h-3.5 text-rose-600" />
              )}
              Kirim ke Telegram
            </button>
          </div>

          {renderResult && (
            <div
              className={`p-3 rounded-xl border text-xs space-y-2 ${
                renderResult.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              <p className="font-bold">{renderResult.modelLabel}</p>
              <p className="text-[11px] leading-relaxed">{renderResult.message}</p>
              {renderResult.videoUrl && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={renderResult.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    download
                    className="h-9 px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Video MP4
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Opsi 3: Paket Google Flow Pro di Luar Aplikasi */}
      {selectedOption === "flow_pro" && (
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-rose-900">
                  Paket Siap Pakai — Google Flow Pro (Hemat Kredit)
                </p>
                <p className="text-[11px] text-rose-700">
                  Unduh Keyframe, salin Prompt 9:16 &amp; Skrip, atau kirim 1 klik ke
                  Telegram HP Anda.
                </p>
              </div>
              <Sparkles className="w-5 h-5 text-rose-600 shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadKeyframe}
                className="h-11 rounded-xl bg-white hover:bg-slate-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Unduh Foto Keyframe 9:16
              </button>

              <button
                type="button"
                disabled={sendingTg}
                onClick={() => handleSendTelegram()}
                className="h-11 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                {sendingTg ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Kirim Paket ke Telegram
              </button>
            </div>
          </div>

          {/* Prompt Gerakan 9:16 English */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-800">
                Prompt Gerakan 9:16 (Bahasa Inggris — Khusus Google Flow)
              </span>
              <button
                type="button"
                onClick={() =>
                  handleCopy("prompt", scriptResult.flowMotionPromptEn)
                }
                className="h-7 px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
              >
                {copiedField === "prompt" ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" /> Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> Salin Prompt
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] font-mono text-slate-700 bg-white rounded-lg p-2.5 border border-slate-200/80 leading-relaxed">
              {scriptResult.flowMotionPromptEn}
            </p>
          </div>

          {/* Skrip Voiceover */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-800">
                Skrip Voiceover (HOOK Terkunci + Parafrase Isi)
              </span>
              <button
                type="button"
                onClick={() => handleCopy("script", scriptResult.fullVoiceover)}
                className="h-7 px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
              >
                {copiedField === "script" ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" /> Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> Salin Skrip
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-slate-700 bg-white rounded-lg p-2.5 border border-slate-200/80 whitespace-pre-line leading-relaxed">
              {scriptResult.fullVoiceover}
            </p>
          </div>

          {/* Panduan Singkat 5 Langkah Google Flow */}
          <div className="p-3.5 rounded-2xl bg-slate-900 text-slate-100 space-y-2">
            <p className="text-xs font-bold text-rose-300">
              Panduan Singkat 5 Langkah Pakai di Google Flow Pro:
            </p>
            <ol className="space-y-1.5 text-[11px] text-slate-200 list-decimal list-inside leading-relaxed">
              {FLOW_GUIDE_STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* Telegram Status Feedback */}
      {tgResult && (
        <div
          className={`flex items-start gap-2 p-3 rounded-xl border text-xs font-medium ${
            tgResult.ok
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {tgResult.ok ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          )}
          <span>{tgResult.message}</span>
        </div>
      )}
    </section>
  );
}
