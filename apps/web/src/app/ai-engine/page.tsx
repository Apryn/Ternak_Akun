"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronDown, ChevronUp, Copy, Download, Film, Layers, Loader2, Music, Sparkles } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { API_BASE_URL, apiRequest, getStoredToken } from "@/lib/api";

const TRADING_PRESETS = [
  "Kenapa 90% Trader Pemula Loss di 3 Bulan Pertama?",
  "Aturan Risiko 1% - 2% Agar Modal Trading Tidak Habis",
  "Cara Membaca Support & Resistance untuk Pemula",
  "3 Jebakan Psikologi FOMO & Revenge Trading",
  "Risk Reward Ratio 1:2 — Rahasia Disiplin Trading",
  "Ciri Breakout Valid vs Fakeout di Candlestick",
  "Kenapa Kesabaran Lebih Penting dari Banyak Entry",
  "Cara Membuat Trading Journal yang Bikin Konsisten",
];

interface AiStatus {
  provider: string;
  model: string;
  isMock: boolean;
}

interface AccountOption {
  id: string;
  handle: string;
  displayName: string;
}

interface OneClickResult {
  generationId: string;
  contentPostId: string | null;
  mediaAssetId: string;
  title: string;
  hook: string;
  scriptText: string;
  caption: string;
  hashtags: string[];
}

interface MediaAssetItem {
  id: string;
  originalFilename: string | null;
  sizeBytes: number | null;
  durationSeconds: number | null;
  processingStatus: string;
  processingError: string | null;
}

export default function AiEnginePage() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [topicTitle, setTopicTitle] = useState(TRADING_PRESETS[0]!);
  const [videoStyle, setVideoStyle] = useState<"story" | "infographic">("story");
  const [voiceGender, setVoiceGender] = useState<"male" | "female">("male");
  const [enableBgm, setEnableBgm] = useState(true);
  const [customNotes, setCustomNotes] = useState("");
  const [socialAccountId, setSocialAccountId] = useState("");
  const [running, setRunning] = useState(false);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<OneClickResult | null>(null);
  const [activeMedia, setActiveMedia] = useState<MediaAssetItem | null>(null);
  const [recentVideos, setRecentVideos] = useState<MediaAssetItem[]>([]);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const token = getStoredToken();

  const isWorking =
    running || (Boolean(activeJob) && activeMedia?.processingStatus === "PROCESSING");

  useEffect(() => {
    if (!isWorking) return;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isWorking]);

  const progressInfo = (() => {
    if (activeMedia?.processingStatus === "READY") {
      return { percent: 100, label: "Selesai! Video MotionFormat + suara siap diputar & diunduh." };
    }
    if (activeMedia?.processingStatus === "FAILED") {
      return { percent: 100, label: "Render gagal. Silakan coba lagi." };
    }
    if (running) {
      return {
        percent: Math.min(24, 8 + elapsedSec * 3),
        label: "Tahap 1/4 · Gemini menulis script, caption & hashtag edukasi trading...",
      };
    }
    if (elapsedSec < 20) {
      return {
        percent: Math.min(48, 25 + Math.round((elapsedSec / 20) * 23)),
        label: "Tahap 2/4 · AI Art Director merancang 4 scene & ilustrasi SVG kustom...",
      };
    }
    if (elapsedSec < 40) {
      return {
        percent: Math.min(72, 48 + Math.round(((elapsedSec - 20) / 20) * 24)),
        label: "Tahap 3/4 · Membuat suara narasi Bahasa Indonesia & menyusun timeline...",
      };
    }
    return {
      percent: Math.min(95, 72 + Math.round(((elapsedSec - 40) / 50) * 23)),
      label: "Tahap 4/4 · Remotion merender video 1080×1920 (30fps) ke MP4...",
    };
  })();

  const loadBase = useCallback(async () => {
    try {
      const [s, a, m] = await Promise.all([
        apiRequest<AiStatus>("/ai/status"),
        apiRequest<{ items: AccountOption[] }>("/accounts"),
        apiRequest<{ items: MediaAssetItem[] }>("/media?assetType=VIDEO"),
      ]);
      setStatus(s);
      setAccounts(a.items);
      setRecentVideos(m.items.slice(0, 6));
      if (activeJob) {
        const found = m.items.find((x) => x.id === activeJob.mediaAssetId) ?? null;
        setActiveMedia(found);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat Studio Trading");
    }
  }, [activeJob]);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  // Auto-poll while active 1-click video OR any recent video is still rendering
  useEffect(() => {
    const hasAnyProcessing =
      (Boolean(activeJob) && (!activeMedia || activeMedia.processingStatus === "PROCESSING")) ||
      recentVideos.some((v) => v.processingStatus === "PROCESSING");
    if (!hasAnyProcessing) return;
    const timer = setInterval(() => void loadBase(), 3000);
    return () => clearInterval(timer);
  }, [activeJob, activeMedia, recentVideos, loadBase]);

  const handleOneClickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunning(true);
    setElapsedSec(0);
    setError(null);
    setActiveMedia(null);
    try {
      const res = await apiRequest<OneClickResult>("/ai/create-trading-video", {
        method: "POST",
        body: {
          topicTitle,
          nicheName: "Edukasi Trading & Manajemen Risiko",
          pillarName: "Edukasi Trader Pemula",
          socialAccountId: socialAccountId || undefined,
          videoStyle,
          voiceGender,
          enableBgm,
          customNotes: customNotes.trim() || undefined,
        },
      });
      setActiveJob(res);
      setActiveMedia({
        id: res.mediaAssetId,
        originalFilename: `${res.title}.mp4`,
        sizeBytes: 0,
        durationSeconds: 20,
        processingStatus: "PROCESSING",
        processingError: null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat video trading");
    } finally {
      setRunning(false);
    }
  };

  const handleBatchCreate = async () => {
    setBatchRunning(true);
    setBatchMessage(null);
    setError(null);
    try {
      const startIdx = Math.floor(Math.random() * TRADING_PRESETS.length);
      const picked = [
        TRADING_PRESETS[startIdx % TRADING_PRESETS.length]!,
        TRADING_PRESETS[(startIdx + 2) % TRADING_PRESETS.length]!,
        TRADING_PRESETS[(startIdx + 5) % TRADING_PRESETS.length]!,
      ];
      const res = await apiRequest<{ queuedCount: number }>("/ai/create-trading-batch", {
        method: "POST",
        body: {
          topics: picked,
          socialAccountId: socialAccountId || undefined,
          enableBgm,
        },
      });
      setBatchMessage(
        `${res.queuedCount} video berbeda (campuran Cerita Karakter + Infografis, Suara Pria + Wanita, BGM) masuk antrean render otomatis!`,
      );
      await loadBase();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat batch video");
    } finally {
      setBatchRunning(false);
    }
  };

  const copyCaption = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 2000);
  };

  return (
    <PageContainer
      title="Studio Video Trading (1 Klik)"
      description="Bangun riwayat konten edukasi trading yang konsisten untuk akun TikTok Anda — 1 klik langsung jadi Video MotionFormat (.mp4) + Suara + Caption."
      actions={
        status ? (
          <Badge variant={status.isMock ? "warning" : "success"}>
            {status.isMock ? "Mode Contoh (Mock)" : `AI Aktif (${status.model})`}
          </Badge>
        ) : null
      }
    >
      {error ? (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-red-300">
          {error}
        </div>
      ) : null}
      {batchMessage ? (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          {batchMessage}
        </div>
      ) : null}

      {/* Main 1-Click Trading Video Generator */}
      <Card className="border-primary/35 bg-primary/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">1. Pilih atau Ketik Topik Edukasi Trading</CardTitle>
          <CardDescription>
            Konten otomatis difokuskan pada edukasi (manajemen risiko, psikologi, baca chart) tanpa janji pasti profit agar aman dan relevan untuk akun trading sebelum dipakai Live.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setVideoStyle("story")}
              className={`rounded-lg border p-3 text-left transition-colors ${
                videoStyle === "story"
                  ? "border-orange-400 bg-orange-500/15 text-foreground"
                  : "border-border bg-background/60 text-muted-foreground hover:border-orange-400/50"
              }`}
            >
              <div className="text-xs font-bold">Cerita Karakter (Storytelling Episodik)</div>
              <div className="text-[11px] opacity-80 mt-0.5">
                Karakter animasi berekspresi + latar hujan/kamar/kafe + alur cerita 5 adegan + subtitle viral
              </div>
            </button>
            <button
              type="button"
              onClick={() => setVideoStyle("infographic")}
              className={`rounded-lg border p-3 text-left transition-colors ${
                videoStyle === "infographic"
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border bg-background/60 text-muted-foreground hover:border-primary/50"
              }`}
            >
              <div className="text-xs font-bold">Infografis Chart (MotionFormat)</div>
              <div className="text-[11px] opacity-80 mt-0.5">
                10 visual grafik trading bergerak (Candlestick, Breakout, Radar, Timbangan Risiko) + 6 tema studio
              </div>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {TRADING_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTopicTitle(preset)}
                className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                  topicTitle === preset
                    ? "border-primary bg-primary/20 text-foreground font-medium"
                    : "border-border bg-background/70 text-muted-foreground hover:border-primary/50 hover:text-foreground"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => void handleOneClickCreate(e)} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <input
                required
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                placeholder="Ketik topik edukasi trading..."
                className="md:col-span-2 rounded-md border border-border bg-background px-3.5 py-2.5 text-sm"
              />
              <select
                value={socialAccountId}
                onChange={(e) => setSocialAccountId(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2.5 text-xs"
              >
                <option value="">Simpan untuk Akun (Opsional)</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.handle} ({a.displayName})
                  </option>
                ))}
              </select>
              <Button type="submit" disabled={running || batchRunning} className="h-10 font-semibold">
                <Sparkles className="h-4 w-4 mr-1.5" />
                {running ? "Menyiapkan..." : "Buat Video (.mp4)"}
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-4 items-center">
              <input
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Poin / cerita khusus Anda (opsional, mis. sebutkan Secmon Bot / aturan pribadi...)"
                className="md:col-span-2 rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
              <div className="flex items-center gap-2">
                <select
                  value={voiceGender}
                  onChange={(e) => setVoiceGender(e.target.value as "male" | "female")}
                  className="flex-1 rounded-md border border-border bg-background px-2.5 py-2 text-xs"
                >
                  <option value="male">Suara Pria (Ardi)</option>
                  <option value="female">Suara Wanita (Gadis)</option>
                </select>
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableBgm}
                    onChange={(e) => setEnableBgm(e.target.checked)}
                  />
                  <Music className="h-3.5 w-3.5 text-primary" />
                  BGM
                </label>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={running || batchRunning}
                onClick={() => void handleBatchCreate()}
                className="h-9 text-xs font-semibold"
              >
                <Layers className="h-3.5 w-3.5 mr-1.5" />
                {batchRunning ? "Mengantrekan..." : "Batch 3 Video Sekaligus"}
              </Button>
            </div>
          </form>

          {isWorking ? (
            <div className="rounded-lg border border-primary/35 bg-background/80 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">{progressInfo.label}</span>
                <span className="font-semibold text-primary tabular-nums">
                  {progressInfo.percent}% · {elapsedSec}s
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-primary to-violet-500 transition-all duration-700 ease-out"
                  style={{ width: `${progressInfo.percent}%` }}
                />
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Live Output Card (Video + Download + Caption in one place) */}
      {activeJob ? (
        <Card className="border-emerald-500/35">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base">{activeJob.title}</CardTitle>
              <CardDescription>
                {activeMedia?.processingStatus === "READY"
                  ? "Video MotionFormat (.mp4) + suara narasi siap diputar dan diunduh!"
                  : activeMedia?.processingStatus === "FAILED"
                    ? `Render gagal: ${activeMedia.processingError}`
                    : "Sedang merender 4 scene MotionFormat + ilustrasi chart + suara AI (~1 menit)..."}
              </CardDescription>
            </div>
            <Badge
              variant={
                activeMedia?.processingStatus === "READY"
                  ? "success"
                  : activeMedia?.processingStatus === "FAILED"
                    ? "danger"
                    : "warning"
              }
            >
              {activeMedia?.processingStatus ?? "PROCESSING"}
            </Badge>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Left: Video Preview & Download */}
            <div className="space-y-3">
              {activeMedia?.processingStatus === "READY" ? (
                <>
                  <video
                    controls
                    preload="metadata"
                    src={`${API_BASE_URL}/media/${activeMedia.id}/download?token=${encodeURIComponent(token ?? "")}#t=1.2`}
                    className="w-full max-h-[440px] rounded-lg bg-black object-contain"
                  />
                  <a
                    href={`${API_BASE_URL}/media/${activeMedia.id}/download?token=${encodeURIComponent(token ?? "")}`}
                    download={activeMedia.originalFilename ?? `${activeMedia.id}.mp4`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
                  >
                    <Download className="h-4 w-4" />
                    Download Video (.mp4)
                  </a>
                </>
              ) : (
                <div className="flex h-72 flex-col items-center justify-center rounded-lg border border-primary/30 bg-secondary/20 p-6 text-center space-y-3">
                  <div className="flex items-center gap-2 text-primary">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <Film className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">{progressInfo.label}</p>
                  <div className="w-full max-w-xs space-y-1.5">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-primary to-violet-500 transition-all duration-700 ease-out"
                        style={{ width: `${progressInfo.percent}%` }}
                      />
                    </div>
                    <p className="text-xs font-medium text-primary tabular-nums">
                      {progressInfo.percent}% · {elapsedSec} detik
                    </p>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Otomatis refresh sendiri — begitu selesai, video langsung muncul di sini.
                  </p>
                </div>
              )}
            </div>

            {/* Right: Ready-to-Post Caption & Hashtags */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Caption &amp; Hashtag Siap Posting
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void copyCaption(activeJob.caption)}
                >
                  <Copy className="h-3.5 w-3.5 mr-1.5" />
                  {copiedCaption ? "Tersalin!" : "Salin Caption"}
                </Button>
              </div>
              <div className="rounded-md border border-border/70 bg-secondary/30 p-3.5 text-xs whitespace-pre-wrap leading-relaxed">
                {activeJob.caption}
              </div>

              <button
                type="button"
                onClick={() => setShowScript((v) => !v)}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                {showScript ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {showScript ? "Sembunyikan script narasi" : "Lihat script narasi lengkap"}
              </button>
              {showScript ? (
                <div className="rounded-md bg-secondary/20 p-3 text-xs text-muted-foreground whitespace-pre-wrap">
                  {activeJob.scriptText}
                </div>
              ) : null}

              {activeJob.contentPostId ? (
                <div className="flex items-center gap-2 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Otomatis tersimpan di Content Library untuk akun terpilih.</span>
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Recent Rendered Videos */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base">Video Terbaru Anda</CardTitle>
            <CardDescription>Putar atau unduh video yang sudah selesai dirender.</CardDescription>
          </div>
          <Link href="/media" className="text-xs text-primary hover:underline">
            Lihat Semua di Media Library →
          </Link>
        </CardHeader>
        <CardContent>
          {recentVideos.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Belum ada video. Pilih salah satu preset topik trading di atas lalu klik <strong>Buat Video (.mp4)</strong>.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {recentVideos.map((v) => {
                const url = `${API_BASE_URL}/media/${v.id}/download?token=${encodeURIComponent(token ?? "")}`;
                return (
                  <div key={v.id} className="rounded-lg border border-border/70 bg-secondary/20 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{v.originalFilename ?? v.id}</span>
                      <Badge variant={v.processingStatus === "READY" ? "success" : "warning"}>
                        {v.processingStatus}
                      </Badge>
                    </div>
                    {v.processingStatus === "READY" ? (
                      <>
                        <video controls preload="metadata" src={`${url}#t=1.2`} className="w-full max-h-[260px] rounded bg-black object-contain" />
                        <a
                          href={url}
                          download={v.originalFilename ?? `${v.id}.mp4`}
                          className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download .mp4 ({Math.round((v.sizeBytes ?? 0) / 1024)} KB)
                        </a>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-8 px-3 space-y-2.5 rounded-md bg-background/50 border border-dashed border-primary/30">
                        <Loader2 className="h-5 w-5 text-primary animate-spin" />
                        <p className="text-xs font-medium text-foreground">Sedang dirender...</p>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-cyan-400 via-primary to-violet-500 animate-pulse" />
                        </div>
                        <p className="text-[10px] text-muted-foreground">Auto-refresh tiap 3 detik</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
