"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Lock,
  Mic,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { composeKeyframe916, fileToResizedDataUrl } from "@/lib/keyframeCanvas";
import type {
  ApiSettings,
  AvatarProfile,
  ProductVisualSpecs,
  SceneMode,
  StudioHandoff,
  StudioScriptResult,
} from "@/types";
import { StudioStep4Output } from "./StudioStep4Output";

interface StudioTabProps {
  settings: ApiSettings;
  avatar: AvatarProfile | null;
  handoff: StudioHandoff | null;
  onGoSettings: () => void;
}

const SCENE_MODE_INFO: Record<
  SceneMode,
  { title: string; desc: string }
> = {
  A: {
    title: "Mode A — Try-On + Monolog",
    desc: "Avatar memakai baju langsung sambil monolog penjelasan.",
  },
  B: {
    title: "Mode B — Pegang Baju",
    desc: "Avatar memegang baju terlipat/gantungan + jelaskan detail kain & jahitan.",
  },
  C: {
    title: "Mode C — Kombinasi Close-Up",
    desc: "Kombinasi monolog presenter + sorotan close-up detail produk.",
  },
};

export function StudioTab({
  settings,
  avatar,
  handoff,
  onGoSettings,
}: StudioTabProps) {
  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  // Step 1 state
  const [productName, setProductName] = useState(
    handoff?.productName || "Gamis Crinkle Airflow Busui Friendly Premium"
  );
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string>("");
  const [analyzingShot, setAnalyzingShot] = useState(false);
  const [specs, setSpecs] = useState<ProductVisualSpecs | null>(null);
  const [step1Error, setStep1Error] = useState("");

  // Step 2 state
  const [competitorInput, setCompetitorInput] = useState(
    handoff?.referenceHook
      ? `${handoff.referenceHook} Bahannya adem banget, jahitannya rapi, cocok buat harian sampai acara formal.`
      : "Jujur nyesel baru tahu gamis seratus ribuan tapi jatuhnya semewah ini! Bahannya adem, potongannya rapi di badan, dan nggak nerawang."
  );
  const [transcribing, setTranscribing] = useState(false);
  const [transcriptNote, setTranscriptNote] = useState("");
  const [sceneMode, setSceneMode] = useState<SceneMode>("A");
  const [generatingScript, setGeneratingScript] = useState(false);
  const [scriptResult, setScriptResult] = useState<StudioScriptResult | null>(
    null
  );

  // Step 3 state
  const [buildingKeyframe, setBuildingKeyframe] = useState(false);
  const [keyframeDataUrl, setKeyframeDataUrl] = useState<string>("");
  const [keyframeApproved, setKeyframeApproved] = useState(false);

  // Sync handoff changes when user clicks Generate from Tab 1/2/3
  useEffect(() => {
    if (!handoff) return;
    setProductName(handoff.productName);
    if (handoff.referenceHook) {
      setCompetitorInput(
        `${handoff.referenceHook} Bahannya nyaman dipakai seharian, potongannya bikin badan terlihat proporsional, dan stoknya cepat habis.`
      );
    }
    setScriptResult(null);
    setKeyframeDataUrl("");
    setKeyframeApproved(false);
  }, [handoff]);

  async function handleScreenshotUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStep1Error("Unggah file gambar screenshot (JPG, PNG, WebP).");
      return;
    }

    setStep1Error("");
    setAnalyzingShot(true);
    setSpecs(null);
    setKeyframeDataUrl("");
    setKeyframeApproved(false);

    try {
      const dataUrl = await fileToResizedDataUrl(file, 1024);
      setScreenshotDataUrl(dataUrl);

      const res = await fetch("/api/studio/analyze-screenshot", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(settings.geminiKey ? { "x-gemini-key": settings.geminiKey } : {}),
        },
        body: JSON.stringify({
          imageDataUrl: dataUrl,
          productName,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        specs?: ProductVisualSpecs;
        message?: string;
      };
      if (data.ok && data.specs) {
        setSpecs(data.specs);
      } else {
        setStep1Error(data.message || "Gagal membaca screenshot produk.");
      }
    } catch {
      setStep1Error("Gagal memproses file screenshot.");
    } finally {
      setAnalyzingShot(false);
      if (screenshotInputRef.current) screenshotInputRef.current.value = "";
    }
  }

  async function handleAudioUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setTranscribing(true);
    setTranscriptNote("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/studio/transcribe", {
        method: "POST",
        headers: {
          ...(settings.groqKey ? { "x-groq-key": settings.groqKey } : {}),
        },
        body: fd,
      });
      const data = (await res.json()) as {
        ok: boolean;
        transcript?: string;
        providerUsed?: string;
        message?: string;
      };
      if (data.ok && data.transcript) {
        setCompetitorInput(data.transcript);
        setTranscriptNote(data.providerUsed || "Transkrip berhasil.");
      } else {
        setTranscriptNote(data.message || "Gagal transkrip audio.");
      }
    } catch {
      setTranscriptNote("Gagal mengunggah audio ke Groq Whisper.");
    } finally {
      setTranscribing(false);
      if (audioInputRef.current) audioInputRef.current.value = "";
    }
  }

  async function handleGenerateScript(forcedMode?: SceneMode) {
    if (!specs) return;
    setGeneratingScript(true);
    setKeyframeApproved(false);
    try {
      const res = await fetch("/api/studio/script", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(settings.geminiKey ? { "x-gemini-key": settings.geminiKey } : {}),
          ...(settings.groqKey ? { "x-groq-key": settings.groqKey } : {}),
          ...(settings.openrouterKey
            ? { "x-openrouter-key": settings.openrouterKey }
            : {}),
          ...(settings.claudeKey ? { "x-claude-key": settings.claudeKey } : {}),
          ...(settings.openaiKey ? { "x-openai-key": settings.openaiKey } : {}),
        },
        body: JSON.stringify({
          productName,
          specs,
          competitorInput,
          hookOverride: handoff?.referenceHook,
          forcedMode,
          autoFallback: settings.aiAutoFallback,
          fallbackOrder: settings.aiFallbackOrder,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        result?: StudioScriptResult;
      };
      if (data.ok && data.result) {
        setScriptResult(data.result);
        setSceneMode(data.result.detectedMode);
      }
    } finally {
      setGeneratingScript(false);
    }
  }

  async function handleBuildKeyframe(targetMode: SceneMode = sceneMode) {
    if (!screenshotDataUrl) return;
    setBuildingKeyframe(true);
    setKeyframeApproved(false);
    try {
      const composed = await composeKeyframe916({
        avatarDataUrl: avatar?.dataUrl || null,
        productDataUrl: screenshotDataUrl,
        mode: targetMode,
      });
      setKeyframeDataUrl(composed);
    } finally {
      setBuildingKeyframe(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Studio Context Banner */}
      <div className="bg-gradient-to-br from-rose-600 to-pink-600 rounded-2xl p-4 text-white shadow-sm space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Sparkles className="w-4 h-4" />
            <span>AI Lab Studio — 4 Langkah Patuh Regulasi TikTok Shop</span>
          </div>
          {handoff && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/20">
              Dari Tab {handoff.sourceTab}
            </span>
          )}
        </div>
        <p className="text-xs text-rose-100 leading-relaxed">
          Kunci spesifikasi baju dari screenshot asli toko, pertahankan HOOK
          winning 3 detik pertama, verifikasi foto keyframe, lalu render atau
          kirim paket Google Flow Pro ke Telegram.
        </p>
        {handoff && (
          <p className="text-[11px] font-semibold bg-white/15 rounded-xl px-3 py-1.5 mt-1">
            Target: {handoff.productName}
            {handoff.price ? ` • ${formatRupiah(handoff.price)}` : ""}
            {handoff.commissionRate ? ` • Komisi ${handoff.commissionRate}%` : ""}
          </p>
        )}
      </div>

      {/* Avatar Reminder */}
      {!avatar && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Foto Model/Avatar 1x upload belum diisi. Upload dulu di Settings
              agar wajah model konsisten di Keyframe.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoSettings}
            className="h-8 px-2.5 rounded-lg bg-amber-600 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Settings className="w-3 h-3" /> Settings
          </button>
        </div>
      )}

      {/* ==================== LANGKAH 1 (WAJIB) ==================== */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
              1
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Upload Screenshot Halaman Produk Asli
              </h3>
              <p className="text-[11px] text-slate-500">
                Wajib — Pengunci regulasi toko agar AI tidak mengarang warna/bahan
                palsu (Gemini Vision).
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 shrink-0">
            WAJIB
          </span>
        </div>

        <div>
          <label
            htmlFor="studio-product-name"
            className="block text-[11px] font-semibold text-slate-700 mb-1"
          >
            Nama Produk
          </label>
          <input
            id="studio-product-name"
            type="text"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="w-20 h-24 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
            {screenshotDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={screenshotDataUrl}
                alt="Screenshot Produk Asli"
                className="w-full h-full object-cover"
              />
            ) : (
              <ImageIcon className="w-7 h-7 text-slate-300" />
            )}
          </div>

          <div className="flex-1 space-y-2">
            <input
              ref={screenshotInputRef}
              type="file"
              accept="image/*"
              onChange={handleScreenshotUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={analyzingShot}
              onClick={() => screenshotInputRef.current?.click()}
              className="h-10 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              {analyzingShot ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              {analyzingShot
                ? "Membaca Spesifikasi..."
                : screenshotDataUrl
                  ? "Ganti Screenshot Produk"
                  : "Upload Screenshot Produk"}
            </button>
            <p className="text-[11px] text-slate-500 leading-snug">
              Langkah 2–4 otomatis terbuka setelah screenshot produk terbaca &amp;
              terkunci.
            </p>
          </div>
        </div>

        {step1Error && (
          <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {step1Error}
          </p>
        )}

        {specs && (
          <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-emerald-900 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Spesifikasi Baju Terkunci
              </span>
              <span className="text-[10px] font-medium text-emerald-700">
                {specs.providerUsed}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-800 pt-1">
              <p>
                <strong>Warna:</strong> {specs.color}
              </p>
              <p>
                <strong>Motif:</strong> {specs.pattern}
              </p>
              <p>
                <strong>Bahan:</strong> {specs.fabric}
              </p>
              <p>
                <strong>Potongan:</strong> {specs.cuttingDetails}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* ==================== LANGKAH 2 ==================== */}
      <section
        className={`bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3 transition ${
          !specs ? "opacity-55 pointer-events-none" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
              2
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Tiru Gaya Adegan &amp; Kunci Hook (3 Detik)
              </h3>
              <p className="text-[11px] text-slate-500">
                Tempel deskripsi/link/transkrip video winning atau unggah audio
                (Groq Whisper).
              </p>
            </div>
          </div>
        </div>

        {/* Upload Audio/Video for Groq Whisper */}
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <Mic className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="text-[11px] font-medium text-slate-700 truncate">
              {transcriptNote || "Punya file audio/video kompetitor? Transkrip via Groq Whisper"}
            </span>
          </div>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*,video/*"
            onChange={handleAudioUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={transcribing}
            onClick={() => audioInputRef.current?.click()}
            className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer"
          >
            {transcribing ? "Transkrip..." : "Upload Audio"}
          </button>
        </div>

        <textarea
          rows={3}
          value={competitorInput}
          onChange={(e) => setCompetitorInput(e.target.value)}
          placeholder="Tempel link, deskripsi gaya video, atau transkrip video winning kompetitor..."
          className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500 focus:bg-white"
        />

        {/* Scene Mode Selector A / B / C */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(["A", "B", "C"] as SceneMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setSceneMode(m)}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                sceneMode === m
                  ? "bg-rose-50 border-rose-500 ring-1 ring-rose-500/30"
                  : "bg-slate-50 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <p className="text-xs font-bold text-slate-900">
                {SCENE_MODE_INFO[m].title}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                {SCENE_MODE_INFO[m].desc}
              </p>
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={generatingScript || !specs}
          onClick={() => handleGenerateScript()}
          className="w-full h-11 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          {generatingScript ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Wand2 className="w-4 h-4" />
          )}
          {generatingScript
            ? "Mendeteksi Mode Adegan & Membuat Skrip..."
            : "Deteksi Mode Adegan & Buat Skrip (Kunci HOOK)"}
        </button>

        {scriptResult && (
          <div className="space-y-2.5 pt-1">
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-800">
                  <Lock className="w-3.5 h-3.5" />
                  HOOK TERKUNCI (3 Detik Pertama — Kata Identik)
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-600 text-white">
                  Mode {scriptResult.detectedMode}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-900">
                &ldquo;{scriptResult.lockedHook}&rdquo;
              </p>
              <p className="text-[11px] text-rose-700">{scriptResult.modeReason}</p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-800">
                  Isi Penjelasan (Parafrase Anti-Duplikasi) &amp; CTA
                </span>
                <span className="text-[10px] text-slate-500">
                  {scriptResult.providerUsed}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {scriptResult.paraphrasedBody}
              </p>
              <p className="text-xs font-semibold text-emerald-700">
                CTA: {scriptResult.ctaLine}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* ==================== LANGKAH 3 ==================== */}
      <section
        className={`bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3 transition ${
          !scriptResult ? "opacity-55 pointer-events-none" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
              3
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Preview Foto Keyframe Presisi (9:16)
              </h3>
              <p className="text-[11px] text-slate-500">
                Gabungan Foto Model 1x Upload + Screenshot Produk Asli sesuai Mode{" "}
                {sceneMode}.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={buildingKeyframe || !scriptResult}
          onClick={() => handleBuildKeyframe(sceneMode)}
          className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          {buildingKeyframe ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          {keyframeDataUrl
            ? `Regenerate Keyframe (Mode ${sceneMode})`
            : `Generate Preview Foto Keyframe (Mode ${sceneMode})`}
        </button>

        {keyframeDataUrl && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-3 items-start">
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-500 uppercase text-center">
                  Screenshot Toko Asli
                </p>
                <div className="aspect-[9/16] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={screenshotDataUrl}
                    alt="Referensi Toko Asli"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-[10px] font-bold text-rose-600 uppercase text-center">
                  Preview Keyframe 9:16
                </p>
                <div className="aspect-[9/16] rounded-2xl overflow-hidden border-2 border-rose-500 bg-slate-100 shadow-md">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={keyframeDataUrl}
                    alt="Preview Keyframe 9:16"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setKeyframeApproved(true)}
              className={`w-full h-11 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                keyframeApproved
                  ? "bg-emerald-600 text-white"
                  : "bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100"
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {keyframeApproved
                ? "Keyframe Terkonfirmasi 100% Mirip — Lanjut ke Langkah 4"
                : "Konfirmasi Baju 100% Mirip Halaman Toko & Buka Langkah 4"}
            </button>
          </div>
        )}
      </section>

      {/* ==================== LANGKAH 4 ==================== */}
      {keyframeApproved && scriptResult && keyframeDataUrl && (
        <StudioStep4Output
          settings={settings}
          productName={productName}
          sceneMode={sceneMode}
          scriptResult={scriptResult}
          keyframeDataUrl={keyframeDataUrl}
        />
      )}
    </div>
  );
}
