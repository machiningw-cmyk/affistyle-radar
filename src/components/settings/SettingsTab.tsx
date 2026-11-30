"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  FileSpreadsheet,
  Film,
  Loader2,
  Save,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import type {
  AiProvider,
  ApiSettings,
  AvatarProfile,
  CsvDataset,
  FalVideoModel,
  KalodataHeaderMode,
  QuotaState,
  TikTokDataProvider,
  VideoEngine,
} from "@/types";
import { ApiKeyField } from "./ApiKeyField";
import { AvatarUploader } from "./AvatarUploader";

interface SettingsTabProps {
  settings: ApiSettings;
  quota: QuotaState;
  avatar: AvatarProfile | null;
  csvDataset: CsvDataset | null;
  onUpdateSettings: (next: ApiSettings) => void;
  onSaveAvatar: (profile: AvatarProfile) => Promise<void>;
  onRemoveAvatar: () => Promise<void>;
  onSaveCsv: (dataset: CsvDataset) => Promise<void>;
  onRemoveCsv: () => Promise<void>;
}

const AI_LABELS: Record<AiProvider, string> = {
  gemini: "Gemini (Utama Gratis + Vision)",
  groq: "Groq (Gratis + Whisper)",
  openrouter: "OpenRouter (:free)",
  claude: "Claude (Opsional)",
  openai: "OpenAI (Opsional)",
};

function parseSimpleCsv(text: string): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const sep = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
  const splitRow = (line: string) =>
    line.split(sep).map((cell) => cell.replace(/^"|"$/g, "").trim());

  const headers = splitRow(lines[0]);
  const rows = lines.slice(1, 501).map((line) => {
    const cols = splitRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h || `col_${i + 1}`] = cols[i] ?? "";
    });
    return obj;
  });
  return { headers, rows };
}

export function SettingsTab({
  settings,
  quota,
  avatar,
  csvDataset,
  onUpdateSettings,
  onSaveAvatar,
  onRemoveAvatar,
  onSaveCsv,
  onRemoveCsv,
}: SettingsTabProps) {
  const [draft, setDraft] = useState<ApiSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [csvError, setCsvError] = useState("");
  const [showKaloAdv, setShowKaloAdv] = useState(false);
  const [testingLiveCall, setTestingLiveCall] = useState(false);
  const [liveCallResult, setLiveCallResult] = useState<{
    ok: boolean;
    httpStatus?: number;
    endpoint?: string;
    rawSnippet?: string;
    message: string;
  } | null>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  async function handleTestOneRealCall() {
    if (!draft.kalodataKey.trim()) {
      setLiveCallResult({
        ok: false,
        message: "Isi Kalodata API Key terlebih dahulu sebelum Test 1 Call Asli.",
      });
      return;
    }
    setTestingLiveCall(true);
    setLiveCallResult(null);
    try {
      const res = await fetch("/api/tiktok-sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tiktok-api-key": draft.kalodataKey.trim(),
        },
        body: JSON.stringify({
          type: "products",
          provider: "kalodata",
          kalodataProductEndpoint: draft.kalodataProductEndpoint,
          kalodataHeaderMode: draft.kalodataHeaderMode,
          kalodataCustomHeaderName: draft.kalodataCustomHeaderName,
          testOnly: true,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        httpStatus?: number;
        endpoint?: string;
        rawSnippet?: string;
        message: string;
      };
      setLiveCallResult(data);
    } catch (err) {
      setLiveCallResult({
        ok: false,
        message: `Gagal memanggil /api/tiktok-sync: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setTestingLiveCall(false);
    }
  }

  function patch(partial: Partial<ApiSettings>) {
    const next = { ...draft, ...partial };
    setDraft(next);
    onUpdateSettings(next);
  }

  function handleExplicitSave() {
    onUpdateSettings(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2400);
  }

  function moveFallback(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= draft.aiFallbackOrder.length) return;
    const nextOrder = [...draft.aiFallbackOrder];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(target, 0, moved);
    patch({ aiFallbackOrder: nextOrder });
  }

  async function handleCsvUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvError("");
    try {
      const text = await file.text();
      const parsed = parseSimpleCsv(text);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setCsvError("File CSV kosong atau format header tidak terbaca.");
        return;
      }
      await onSaveCsv({
        id: "tiktok_csv",
        fileName: file.name,
        rowCount: parsed.rows.length,
        headers: parsed.headers,
        rows: parsed.rows,
        uploadedAt: new Date().toISOString(),
      });
      patch({ activeTikTokProvider: "csv" });
    } catch {
      setCsvError("Gagal membaca file CSV.");
    } finally {
      if (csvInputRef.current) csvInputRef.current.value = "";
    }
  }

  const remainingQuota = Math.max(0, quota.maxDaily - quota.kalodataCallsUsed);

  return (
    <div className="space-y-4 pb-6">
      {/* Header Banner */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Pengaturan Multi-API &amp; Avatar
          </h2>
          <p className="text-xs text-slate-500">
            Ganti API Key kapan saja jika kuota habis. Semua key disimpan aman di
            perangkat Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExplicitSave}
          className="h-10 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
        >
          {savedNotice ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Tersimpan
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              Simpan
            </>
          )}
        </button>
      </div>

      {/* 1. Profil Avatar Permanen */}
      <AvatarUploader
        avatar={avatar}
        onSaveAvatar={onSaveAvatar}
        onRemoveAvatar={onRemoveAvatar}
      />

      {/* 2. Penyedia Data TikTok */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-rose-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Penyedia Data TikTok
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ShieldCheck className="w-3 h-3" /> Kuota {remainingQuota}/100
          </span>
        </div>

        {/* Provider selector */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {(
            [
              { id: "kalodata", label: "Kalodata" },
              { id: "echotik", label: "EchoTik" },
              { id: "fastmoss", label: "FastMoss" },
              { id: "apify", label: "Apify" },
              { id: "csv", label: "Upload CSV" },
            ] as { id: TikTokDataProvider; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => patch({ activeTikTokProvider: item.id })}
              className={`h-9 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                draft.activeTikTokProvider === item.id
                  ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Daily Cache toggle */}
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 cursor-pointer">
          <div>
            <p className="text-xs font-bold text-emerald-900">
              Daily Cache Aktif (Hemat 100 Call Kalodata)
            </p>
            <p className="text-[11px] text-emerald-700">
              Data Top 50 Produk &amp; Top 20 Kreator hanya di-fetch 1x/hari lalu
              disimpan di IndexedDB.
            </p>
          </div>
          <input
            type="checkbox"
            checked={draft.dailyCacheEnabled}
            onChange={(e) => patch({ dailyCacheEnabled: e.target.checked })}
            className="w-5 h-5 accent-emerald-600 shrink-0 cursor-pointer"
          />
        </label>

        <div className="space-y-3">
          <ApiKeyField
            id="key-kalodata"
            label="Kalodata API Key (OpenAPI v1)"
            badge="Default"
            badgeTone="rose"
            helperText="Tombol Test Koneksi memanggil GET /credit/balance (0 kredit) & menampilkan sisa saldo."
            placeholder="Masukkan Kalodata Access Key..."
            value={draft.kalodataKey}
            onChange={(kalodataKey) => patch({ kalodataKey })}
            provider="kalodata"
            extraPayload={{
              kalodataHeaderMode: draft.kalodataHeaderMode,
              kalodataCustomHeaderName: draft.kalodataCustomHeaderName,
            }}
          />

          {/* Tombol Test 1 Call Asli + Pengaturan Lanjutan (Opsional) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowKaloAdv((v) => !v)}
              className="text-[11px] font-semibold text-slate-600 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Pengaturan Lanjutan (Opsional)
              {showKaloAdv ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              disabled={testingLiveCall}
              onClick={handleTestOneRealCall}
              className="h-8 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-bold text-rose-700 inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer transition"
            >
              {testingLiveCall ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Zap className="w-3.5 h-3.5" />
              )}
              {testingLiveCall ? "Mengirim 1 Call..." : "Test 1 Call Asli"}
            </button>
          </div>

          {showKaloAdv && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div>
                <label
                  htmlFor="kalodata-endpoint"
                  className="block text-[11px] font-semibold text-slate-700 mb-1"
                >
                  Custom Endpoint URL Product Ranking (POST)
                </label>
                <input
                  id="kalodata-endpoint"
                  type="url"
                  value={draft.kalodataProductEndpoint}
                  onChange={(e) =>
                    patch({ kalodataProductEndpoint: e.target.value })
                  }
                  placeholder="https://www.kalodata.com/openapi/v1/tiktok/product/rank"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-[11px] font-mono text-slate-800 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="kalodata-header-mode"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Nama Header Key
                  </label>
                  <select
                    id="kalodata-header-mode"
                    value={draft.kalodataHeaderMode}
                    onChange={(e) =>
                      patch({
                        kalodataHeaderMode: e.target.value as KalodataHeaderMode,
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-500"
                  >
                    <option value="secret-key">secret-key (Kalodata Default)</option>
                    <option value="access-key">Access-Key</option>
                    <option value="bearer">Authorization: Bearer</option>
                    <option value="x-api-key">X-API-Key</option>
                    <option value="custom">Custom Header Name</option>
                  </select>
                </div>

                {draft.kalodataHeaderMode === "custom" && (
                  <div>
                    <label
                      htmlFor="kalodata-custom-header"
                      className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                      Nama Header Custom
                    </label>
                    <input
                      id="kalodata-custom-header"
                      type="text"
                      value={draft.kalodataCustomHeaderName}
                      onChange={(e) =>
                        patch({ kalodataCustomHeaderName: e.target.value })
                      }
                      placeholder="Contoh: x-kalodata-key"
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                )}
              </div>
              <p className="text-[10px] text-slate-500">
                Cocokkan URL &amp; nama header sesuai dokumen di Kalodata Open
                Center tanpa perlu edit kode ulang.
              </p>
            </div>
          )}

          {liveCallResult && (
            <div
              className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${
                liveCallResult.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              <p className="font-bold">
                {liveCallResult.httpStatus !== undefined
                  ? `HTTP ${liveCallResult.httpStatus}`
                  : "Hasil Test 1 Call"}{" "}
                — {liveCallResult.message}
              </p>
              {liveCallResult.rawSnippet && (
                <pre className="text-[10px] font-mono bg-white/90 border border-slate-200 rounded-lg p-2 overflow-x-auto whitespace-pre-wrap break-all text-slate-700 max-h-36 overflow-y-auto">
                  {liveCallResult.rawSnippet}
                </pre>
              )}
            </div>
          )}
          <ApiKeyField
            id="key-echotik"
            label="EchoTik API Key"
            badge="Cadangan"
            badgeTone="slate"
            placeholder="Opsional — ganti jika kuota Kalodata habis"
            value={draft.echotikKey}
            onChange={(echotikKey) => patch({ echotikKey })}
            provider="echotik"
          />
          <ApiKeyField
            id="key-fastmoss"
            label="FastMoss API Key"
            badge="Cadangan"
            badgeTone="slate"
            placeholder="Opsional — slot cadangan FastMoss"
            value={draft.fastmossKey}
            onChange={(fastmossKey) => patch({ fastmossKey })}
            provider="fastmoss"
          />
          <ApiKeyField
            id="key-apify"
            label="Apify API Token"
            badge="Cadangan"
            badgeTone="slate"
            placeholder="apify_api_..."
            value={draft.apifyKey}
            onChange={(apifyKey) => patch({ apifyKey })}
            provider="apify"
          />
        </div>

        {/* Upload CSV */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-rose-600" />
              <span className="text-xs font-bold text-slate-800">
                Upload CSV Data TikTok (0 Call API)
              </span>
            </div>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="h-8 px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-rose-600" />
              Pilih CSV
            </button>
          </div>

          {csvDataset ? (
            <div className="flex items-center justify-between gap-2 text-[11px] bg-white border border-emerald-200 rounded-lg px-2.5 py-2">
              <span className="text-emerald-800 font-medium truncate">
                {csvDataset.fileName} ({csvDataset.rowCount} baris,{" "}
                {csvDataset.headers.length} kolom)
              </span>
              <button
                type="button"
                onClick={onRemoveCsv}
                className="text-slate-400 hover:text-rose-600 shrink-0 cursor-pointer"
                title="Hapus CSV"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              Ekspor CSV dari Kalodata/FastMoss/EchoTik lalu unggah di sini untuk
              analisa gratis tanpa menyentuh kuota API.
            </p>
          )}
          {csvError && (
            <p className="text-[11px] font-medium text-rose-600">{csvError}</p>
          )}
        </div>
      </section>

      {/* 3. AI Analisa & Scoring (Auto-Fallback) */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-rose-600" />
          <h3 className="text-sm font-bold text-slate-900">
            AI Analisa &amp; Scoring (Auto-Fallback)
          </h3>
        </div>

        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-rose-50/70 border border-rose-200/80 cursor-pointer">
          <div>
            <p className="text-xs font-bold text-rose-900">
              Auto-Fallback Otomatis Saat Limit / Error
            </p>
            <p className="text-[11px] text-rose-700">
              Jika provider utama terkena limit (HTTP 429), sistem otomatis pindah
              ke provider berikutnya sesuai urutan prioritas.
            </p>
          </div>
          <input
            type="checkbox"
            checked={draft.aiAutoFallback}
            onChange={(e) => patch({ aiAutoFallback: e.target.checked })}
            className="w-5 h-5 accent-rose-600 shrink-0 cursor-pointer"
          />
        </label>

        {/* Fallback Priority Order */}
        {draft.aiAutoFallback && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-600 mb-1">
              Urutan Prioritas Auto-Fallback:
            </p>
            {draft.aiFallbackOrder.map((prov, idx) => (
              <div
                key={prov}
                className="flex items-center justify-between gap-2 bg-white border border-slate-200/80 rounded-lg px-2.5 py-1.5 text-xs"
              >
                <span className="font-medium text-slate-700">
                  <span className="inline-block w-5 font-bold text-rose-600">
                    #{idx + 1}
                  </span>
                  {AI_LABELS[prov]}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveFallback(idx, -1)}
                    className="w-6 h-6 rounded-md border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    aria-label="Naikkan prioritas"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === draft.aiFallbackOrder.length - 1}
                    onClick={() => moveFallback(idx, 1)}
                    className="w-6 h-6 rounded-md border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    aria-label="Turunkan prioritas"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-3">
          <ApiKeyField
            id="key-gemini"
            label="Gemini API Key"
            badge="Utama Gratis + Vision"
            badgeTone="emerald"
            placeholder="AIza..."
            helperText="Dipakai untuk deteksi mode adegan (Try-On / Pegang Baju) & parafrase skrip."
            value={draft.geminiKey}
            onChange={(geminiKey) => patch({ geminiKey })}
            provider="gemini"
          />
          <ApiKeyField
            id="key-groq"
            label="Groq API Key"
            badge="Gratis + Whisper"
            badgeTone="emerald"
            placeholder="gsk_..."
            helperText="Sangat cepat untuk transkripsi Whisper & scoring produk saat Gemini limit."
            value={draft.groqKey}
            onChange={(groqKey) => patch({ groqKey })}
            provider="groq"
          />
          <ApiKeyField
            id="key-openrouter"
            label="OpenRouter API Key"
            badge="Gratis (:free)"
            badgeTone="amber"
            placeholder="sk-or-v1-..."
            value={draft.openrouterKey}
            onChange={(openrouterKey) => patch({ openrouterKey })}
            provider="openrouter"
          />
          <ApiKeyField
            id="key-claude"
            label="Claude API Key"
            badge="Opsional"
            badgeTone="slate"
            placeholder="sk-ant-..."
            value={draft.claudeKey}
            onChange={(claudeKey) => patch({ claudeKey })}
            provider="claude"
          />
          <ApiKeyField
            id="key-openai"
            label="OpenAI API Key"
            badge="Opsional"
            badgeTone="slate"
            placeholder="sk-..."
            value={draft.openaiKey}
            onChange={(openaiKey) => patch({ openaiKey })}
            provider="openai"
          />
        </div>
      </section>

      {/* 4. Mesin Video Otomatis */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Film className="w-4 h-4 text-rose-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Mesin Video Otomatis
          </h3>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-700 mb-1.5">
            Mesin Video Default di AI Lab Studio
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "fal", label: "fal.ai" },
                { id: "veo", label: "Veo API" },
                { id: "flow_pro", label: "Flow Pro + TG" },
              ] as { id: VideoEngine; label: string }[]
            ).map((eng) => (
              <button
                key={eng.id}
                type="button"
                onClick={() => patch({ defaultVideoEngine: eng.id })}
                className={`h-9 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  draft.defaultVideoEngine === eng.id
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {eng.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <ApiKeyField
            id="key-fal"
            label="fal.ai API Key"
            badge="Kling Avatar / MiniMax H3 Max"
            badgeTone="rose"
            placeholder="Masukkan fal.ai Key..."
            value={draft.falKey}
            onChange={(falKey) => patch({ falKey })}
            provider="fal"
          />

          <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <span className="text-xs font-semibold text-slate-700">
              Model fal.ai Aktif
            </span>
            <select
              value={draft.falModel}
              onChange={(e) =>
                patch({ falModel: e.target.value as FalVideoModel })
              }
              className="text-xs font-semibold bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-rose-500"
            >
              <option value="kling-avatar">Kling Avatar</option>
              <option value="minimax-h3-max">MiniMax H3 Max</option>
            </select>
          </div>

          <ApiKeyField
            id="key-veo"
            label="Gemini / Veo API Key"
            badge="Google Veo"
            badgeTone="amber"
            placeholder="AIza... (bisa sama atau beda dari Gemini)"
            value={draft.veoKey}
            onChange={(veoKey) => patch({ veoKey })}
            provider="veo"
          />
        </div>
      </section>

      {/* 5. Integrasi Telegram Bot */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Send className="w-4 h-4 text-rose-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Integrasi Telegram (Paket Google Flow Pro)
          </h3>
        </div>
        <p className="text-xs text-slate-500">
          Kirim Keyframe + Prompt Motion + Skrip Hook langsung ke Telegram HP
          Anda dalam 1 klik.
        </p>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="telegram-chat-id"
              className="block text-xs font-semibold text-slate-800 mb-1.5"
            >
              Telegram Chat ID
            </label>
            <input
              id="telegram-chat-id"
              type="text"
              value={draft.telegramChatId}
              onChange={(e) => patch({ telegramChatId: e.target.value })}
              placeholder="Contoh: 123456789 (cek lewat @userinfobot)"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500 focus:bg-white transition"
            />
          </div>

          <ApiKeyField
            id="key-telegram"
            label="Telegram Bot Token"
            badge="BotFather"
            badgeTone="emerald"
            placeholder="123456:ABC-DEF..."
            helperText="Klik Test Koneksi untuk cek bot sekaligus mengirim pesan uji ke Chat ID di atas."
            value={draft.telegramBotToken}
            onChange={(telegramBotToken) => patch({ telegramBotToken })}
            provider="telegram"
            extraPayload={{ chatId: draft.telegramChatId.trim() }}
            testLabel="Test & Kirim"
          />
        </div>
      </section>

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
        <Sparkles className="w-3.5 h-3.5 text-rose-500" />
        <span>Semua perubahan tersimpan otomatis secara lokal.</span>
      </div>
    </div>
  );
}
