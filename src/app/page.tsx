"use client";

import { useEffect, useState } from "react";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { AppHeader } from "@/components/layout/AppHeader";
import { BottomNav } from "@/components/layout/BottomNav";
import { SettingsTab } from "@/components/settings/SettingsTab";
import { AnalyzeTab } from "@/components/tabs/AnalyzeTab";
import { CreatorsTab } from "@/components/tabs/CreatorsTab";
import { ProductsTab } from "@/components/tabs/ProductsTab";
import { StudioTab } from "@/components/tabs/StudioTab";
import {
  getSavedAvatar,
  getSavedCsvDataset,
  removeAvatar,
  removeCsvDataset,
  saveAvatar,
  saveCsvDataset,
} from "@/lib/idb";
import {
  clearUserSession,
  DEFAULT_API_SETTINGS,
  getApiSettings,
  getQuotaState,
  getUserSession,
  saveApiSettings,
  saveUserSession,
} from "@/lib/storage";
import type {
  ApiSettings,
  AvatarProfile,
  CsvDataset,
  NavTabId,
  QuotaState,
  StudioHandoff,
  UserSession,
} from "@/types";

export default function HomePage() {
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<UserSession | null>(null);
  const [activeTab, setActiveTab] = useState<NavTabId>("products");
  const [settings, setSettings] = useState<ApiSettings>(DEFAULT_API_SETTINGS);
  const [quota, setQuota] = useState<QuotaState>({
    date: "",
    kalodataCallsUsed: 0,
    maxDaily: 100,
  });
  const [avatar, setAvatar] = useState<AvatarProfile | null>(null);
  const [csvDataset, setCsvDataset] = useState<CsvDataset | null>(null);
  const [studioHandoff, setStudioHandoff] = useState<StudioHandoff | null>(null);

  useEffect(() => {
    const savedUser = getUserSession();
    const savedSettings = getApiSettings();
    const savedQuota = getQuotaState();
    setUser(savedUser);
    setSettings(savedSettings);
    setQuota(savedQuota);

    Promise.all([getSavedAvatar(), getSavedCsvDataset()])
      .then(([av, csv]) => {
        setAvatar(av);
        setCsvDataset(csv);
      })
      .finally(() => setHydrated(true));
  }, []);

  function refreshQuota() {
    setQuota(getQuotaState());
  }

  function handleLogin(session: UserSession) {
    saveUserSession(session);
    setUser(session);
    setActiveTab("products");
  }

  function handleLogout() {
    clearUserSession();
    setUser(null);
  }

  function handleUpdateSettings(next: ApiSettings) {
    setSettings(next);
    saveApiSettings(next);
  }

  async function handleSaveAvatar(profile: AvatarProfile) {
    await saveAvatar(profile);
    setAvatar(profile);
  }

  async function handleRemoveAvatar() {
    await removeAvatar();
    setAvatar(null);
  }

  async function handleSaveCsv(dataset: CsvDataset) {
    await saveCsvDataset(dataset);
    setCsvDataset(dataset);
  }

  async function handleRemoveCsv() {
    await removeCsvDataset();
    setCsvDataset(null);
  }

  function handleSendToStudio(handoff: StudioHandoff) {
    setStudioHandoff(handoff);
    setActiveTab("studio");
  }

  if (!hydrated) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-100">
        <div className="w-8 h-8 rounded-full border-2 border-rose-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-dvh overflow-y-auto bg-slate-100 flex justify-center">
      <div className="w-full max-w-2xl min-h-dvh bg-slate-50 shadow-xl shadow-slate-900/5 border-x border-slate-200/70 flex flex-col">
        <AppHeader
          user={user}
          quota={quota}
          avatar={avatar}
          onOpenSettings={() => setActiveTab("settings")}
          onLogout={handleLogout}
        />

        <main className="flex-1 px-4 pt-4 pb-28">
          {activeTab === "products" && (
            <ProductsTab
              settings={settings}
              quota={quota}
              onQuotaChanged={refreshQuota}
              onSendToStudio={handleSendToStudio}
              onGoSettings={() => setActiveTab("settings")}
            />
          )}

          {activeTab === "creators" && (
            <CreatorsTab
              settings={settings}
              onQuotaChanged={refreshQuota}
              onSendToStudio={handleSendToStudio}
              onGoSettings={() => setActiveTab("settings")}
            />
          )}

          {activeTab === "analyze" && (
            <AnalyzeTab
              settings={settings}
              onSendToStudio={handleSendToStudio}
              onGoSettings={() => setActiveTab("settings")}
            />
          )}

          {activeTab === "studio" && (
            <StudioTab
              settings={settings}
              avatar={avatar}
              handoff={studioHandoff}
              onGoSettings={() => setActiveTab("settings")}
            />
          )}

          {activeTab === "settings" && (
            <SettingsTab
              settings={settings}
              quota={quota}
              avatar={avatar}
              csvDataset={csvDataset}
              onUpdateSettings={handleUpdateSettings}
              onSaveAvatar={handleSaveAvatar}
              onRemoveAvatar={handleRemoveAvatar}
              onSaveCsv={handleSaveCsv}
              onRemoveCsv={handleRemoveCsv}
            />
          )}
        </main>

        <BottomNav
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          hasAvatar={Boolean(avatar)}
        />
      </div>
    </div>
  );
}
