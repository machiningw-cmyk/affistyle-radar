export type NavTabId = "products" | "creators" | "analyze" | "studio" | "settings";

export type TikTokDataProvider =
  | "kalodata"
  | "echotik"
  | "fastmoss"
  | "apify"
  | "csv";

export type AiProvider =
  | "gemini"
  | "groq"
  | "openrouter"
  | "claude"
  | "openai";

export type VideoEngine = "fal" | "veo" | "flow_pro";

export type FalVideoModel = "kling-avatar" | "minimax-h3-max";

export type DataSourceType =
  | "kalodata"
  | "echotik"
  | "fastmoss"
  | "apify"
  | "csv"
  | "simulation";

export interface UserSession {
  email: string;
  name: string;
  isDemo: boolean;
  loggedInAt: string;
}

export type KalodataHeaderMode =
  | "secret-key"
  | "access-key"
  | "bearer"
  | "x-api-key"
  | "custom";

export interface ApiSettings {
  activeTikTokProvider: TikTokDataProvider;
  dailyCacheEnabled: boolean;
  kalodataKey: string;
  kalodataProductEndpoint: string;
  kalodataHeaderMode: KalodataHeaderMode;
  kalodataCustomHeaderName: string;
  echotikKey: string;
  fastmossKey: string;
  apifyKey: string;

  aiAutoFallback: boolean;
  aiFallbackOrder: AiProvider[];
  geminiKey: string;
  groqKey: string;
  openrouterKey: string;
  claudeKey: string;
  openaiKey: string;

  defaultVideoEngine: VideoEngine;
  falKey: string;
  falModel: FalVideoModel;
  veoKey: string;

  telegramBotToken: string;
  telegramChatId: string;
}

export interface AvatarProfile {
  id: "user_avatar";
  dataUrl: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface CsvDataset {
  id: "tiktok_csv";
  fileName: string;
  rowCount: number;
  headers: string[];
  rows: Record<string, string>[];
  uploadedAt: string;
}

export interface QuotaState {
  date: string;
  kalodataCallsUsed: number;
  maxDaily: number;
}

export interface ConnectionTestResult {
  ok: boolean;
  provider: string;
  status: "connected" | "error" | "missing";
  message: string;
  latencyMs?: number;
}

// --- Research Tabs Types ---
export interface DailyTrendPoint {
  day: string;
  totalSales: number;
  aiSales: number;
  nonAiSales: number;
  affiliators: number;
}

export interface ProductCreatorRef {
  id: string;
  handle: string;
  displayName: string;
  isAi: boolean;
  aiConfidence: number; // 0-100
  sold1d: number;
  gmv1d: number;
  hookSample: string;
}

export interface ProductWinningVideo {
  id: string;
  creatorHandle: string;
  creatorName: string;
  isAi: boolean;
  soldCount: number;
  gmvRp: number;
  hookSummary: string;
  postedDate: string;
  tiktokVideoUrl: string;
}

export interface ProductItem {
  id: string; // TikTok Product ID
  rank: number;
  name: string;
  subCategory: string;
  shopName: string;
  tiktokProductUrl: string;
  price: number;
  commissionRate: number; // percent e.g. 15
  commissionRp: number;
  sold1d: number; // non-LIVE video/yellow basket only
  gmv1d: number;
  isPreOrder: boolean; // always false after filter
  isNonLiveOnly: boolean; // always true
  aiSalesShare: number; // percent 0-100
  aiSold1d: number;
  nonAiSold1d: number;
  aiAffiliatorCount: number;
  nonAiAffiliatorCount: number;
  aiScore: number; // 0-100
  aiScoreReason: string;
  aiClassifierLabel: "Dominan AI" | "Campuran AI" | "Dominan Non-AI";
  trend30d: DailyTrendPoint[];
  topCreators: ProductCreatorRef[];
  winningVideosAllTime: ProductWinningVideo[];
  winningVideos7d: ProductWinningVideo[];
}

export interface CreatorDailyRevenue {
  day: string;
  commissionRp: number;
  gmvRp: number;
}

export interface CreatorTopProduct {
  productId: string;
  name: string;
  price: number;
  commissionRate: number;
  sold30d: number;
  estimatedCommissionRp: number;
  tiktokProductUrl: string;
}

export interface CreatorTopVideo {
  id: string;
  title: string;
  linkedProductName: string;
  linkedProductId: string;
  hookText: string;
  views: number;
  likes: number;
  sold: number;
  estimatedCommissionRp: number;
  conversionRate: number;
  durationSec: number;
  postedDate: string;
  postedAgo: string;
  tiktokVideoUrl: string;
}

export interface CreatorProfile {
  id: string;
  rank: number;
  handle: string;
  displayName: string;
  tiktokProfileUrl: string;
  niche: string;
  followers: number;
  isAiCreator: boolean;
  aiStyleTag: string; // e.g. "AI Try-On Model", "AI Lookbook Avatar"
  gmv30d: number;
  avgCommissionRate: number; // percent
  estimatedCommission30d: number; // gmv30d * avgCommissionRate / 100
  checkout30d: number;
  revenue30d: CreatorDailyRevenue[];
  topProducts: CreatorTopProduct[];
  topVideos: CreatorTopVideo[];
  recentTop5Videos7d: CreatorTopVideo[];
}

export interface SearchProductCandidate {
  id: string;
  name: string;
  shopName: string;
  price: number;
  commissionRate: number;
  sold1d: number;
  tiktokProductUrl: string;
  matchScore: number;
}

export interface SearchCreatorCandidate {
  id: string;
  handle: string;
  displayName: string;
  niche: string;
  followers: number;
  estimatedCommission30d: number;
  tiktokProfileUrl: string;
  matchScore: number;
}

export interface DailyCacheEntry<T> {
  cacheKey: string;
  date: string;
  source: DataSourceType;
  syncedAt: string;
  filteredPreOrderCount: number;
  items: T[];
}

export interface AnalysisCacheEntry {
  queryKey: string;
  mode: "product" | "creator";
  query: string;
  cachedAt: string;
  product?: ProductItem;
  creator?: CreatorProfile;
}

export interface StudioHandoff {
  sourceTab: "products" | "creators" | "analyze";
  productId?: string;
  productName: string;
  price?: number;
  commissionRate?: number;
  referenceCreator?: string;
  referenceHook?: string;
}

export type SceneMode = "A" | "B" | "C";

export interface ProductVisualSpecs {
  color: string;
  pattern: string;
  fabric: string;
  cuttingDetails: string;
  complianceNote: string;
  providerUsed: string;
}

export interface StudioScriptResult {
  detectedMode: SceneMode;
  modeReason: string;
  lockedHook: string;
  paraphrasedBody: string;
  ctaLine: string;
  fullVoiceover: string;
  flowMotionPromptEn: string;
  providerUsed: string;
}

export interface VideoRenderResult {
  ok: boolean;
  engine: "fal" | "veo";
  modelLabel: string;
  status: "completed" | "queued" | "simulated";
  videoUrl?: string;
  requestId?: string;
  message: string;
}

