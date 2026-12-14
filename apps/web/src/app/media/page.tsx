"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Film, RefreshCw, Trash2, Upload } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { API_BASE_URL, apiRequest, getStoredToken } from "@/lib/api";

interface MediaResponse {
  ffmpegStatus: {
    ffmpegInstalled: boolean;
    ffprobeInstalled: boolean;
    mode: string;
  };
  items: Array<{
    id: string;
    assetType: string;
    originalFilename: string | null;
    mimeType: string;
    sizeBytes: number | null;
    durationSeconds: number | null;
    width: number | null;
    height: number | null;
    processingStatus: string;
    processingError: string | null;
    createdAt: string;
  }>;
}

export default function MediaPage() {
  const [data, setData] = useState<MediaResponse | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [renderTitle, setRenderTitle] = useState("");
  const [renderHook, setRenderHook] = useState("");
  const [renderScript, setRenderScript] = useState("");
  const [backgroundAssetId, setBackgroundAssetId] = useState("");
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const token = getStoredToken();

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<MediaResponse>("/media");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat Media Library");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Auto-poll every 2.5s while any video is still rendering
  useEffect(() => {
    const hasProcessing = data?.items.some((i) => i.processingStatus === "PROCESSING");
    if (!hasProcessing) return;
    const timer = setInterval(() => void load(), 2500);
    return () => clearInterval(timer);
  }, [data, load]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError(null);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      await apiRequest("/media/upload", { method: "POST", body: fd, isFormData: true });
      setFile(null);
      setMessage("File berhasil diunggah ke Media Library.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload gagal");
    } finally {
      setUploading(false);
    }
  };

  const handleQuickRender = async (e: React.FormEvent) => {
    e.preventDefault();
    setRendering(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/media/render-video", {
        method: "POST",
        body: {
          title: renderTitle,
          hook: renderHook || renderTitle,
          scriptText: renderScript || renderTitle,
          durationSeconds: 12,
          backgroundAssetId: backgroundAssetId || undefined,
        },
      });
      setRenderTitle("");
      setRenderHook("");
      setRenderScript("");
      setMessage("Render video .mp4 (9:16) dimulai — tunggu beberapa detik sampai siap diputar.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal merender video");
    } finally {
      setRendering(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus media ini secara permanen?")) return;
    try {
      await apiRequest(`/media/${id}`, { method: "DELETE" });
      setMessage("Media dihapus.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus media");
    }
  };

  return (
    <PageContainer
      title="Media Library & Video Hasil Render"
      description="Putar, download video .mp4 (9:16) hasil render FFmpeg, atau unggah video/gambar manual."
      actions={
        <div className="flex items-center gap-2">
          {data ? (
            <Badge variant={data.ffmpegStatus.ffmpegInstalled ? "success" : "warning"}>
              FFmpeg: {data.ffmpegStatus.ffmpegInstalled ? "AKTIF" : "TIDAK TERPASANG"}
            </Badge>
          ) : null}
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" />
            Refresh
          </Button>
        </div>
      }
    >
      {error ? (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-red-300">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          {message}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Render Video Cepat (.mp4 9:16)</CardTitle>
            <CardDescription>Ketik judul &amp; teks, FFmpeg akan merender video vertikal TikTok otomatis.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleQuickRender(e)} className="space-y-2.5">
              <input
                required
                value={renderTitle}
                onChange={(e) => setRenderTitle(e.target.value)}
                placeholder="Judul Video (contoh: 3 Tanda Oli Motor Wajib Diganti)"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
              <input
                value={renderHook}
                onChange={(e) => setRenderHook(e.target.value)}
                placeholder="Hook 3 detik pertama (opsional)"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                value={renderScript}
                onChange={(e) => setRenderScript(e.target.value)}
                placeholder="Isi teks narasi (akan dibacakan suara AI Gemini + jadi subtitle TikTok)..."
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
              />
              <select
                value={backgroundAssetId}
                onChange={(e) => setBackgroundAssetId(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
              >
                <option value="">Background Default (Dark + Progress Bar)</option>
                {(data?.items ?? [])
                  .filter((i) => i.assetType === "IMAGE")
                  .map((img) => (
                    <option key={img.id} value={img.id}>
                      Foto Background: {img.originalFilename ?? img.id} (Efek Zoom Ken Burns)
                    </option>
                  ))}
              </select>
              <Button type="submit" size="sm" disabled={rendering}>
                <Film className="h-3.5 w-3.5 mr-1.5" />
                {rendering ? "Memulai Render..." : "Render Video (.mp4)"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upload Video / Gambar Manual</CardTitle>
            <CardDescription>Mendukung MP4, MOV, WebM, JPEG, PNG, WebP (maks. 250 MB).</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleUpload(e)} className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="text-xs text-muted-foreground"
              />
              <Button type="submit" size="sm" disabled={!file || uploading}>
                <Upload className="h-3.5 w-3.5 mr-1.5" />
                {uploading ? "Mengunggah..." : "Upload File"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daftar Video &amp; Media ({data?.items.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent>
          {!data || data.items.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Belum ada video. Klik <strong>Render Video (.mp4)</strong> di atas atau dari halaman <strong>AI Content Engine</strong>.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {data.items.map((item) => {
                const mediaUrl = `${API_BASE_URL}/media/${item.id}/download?token=${encodeURIComponent(token ?? "")}`;
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border/70 bg-secondary/20 p-3 space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">{item.originalFilename ?? item.id}</span>
                        <Badge
                          variant={
                            item.processingStatus === "READY"
                              ? "success"
                              : item.processingStatus === "FAILED"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {item.processingStatus}
                        </Badge>
                      </div>

                      {item.assetType === "VIDEO" && item.processingStatus === "READY" ? (
                        <video
                          controls
                          preload="metadata"
                          src={`${mediaUrl}#t=1.2`}
                          className="w-full max-h-[360px] rounded-md bg-black object-contain"
                        />
                      ) : item.assetType === "IMAGE" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`${mediaUrl}#t=1.2`}
                          alt={item.originalFilename ?? "Media"}
                          className="w-full max-h-[240px] rounded-md bg-black object-contain"
                        />
                      ) : (
                        <div className="rounded-md border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                          {item.processingStatus === "PROCESSING"
                            ? "Sedang merender video .mp4 dengan FFmpeg..."
                            : item.processingError || "Menunggu pemrosesan..."}
                        </div>
                      )}

                      <p className="text-[11px] text-muted-foreground">
                        {item.mimeType} · {Math.round((item.sizeBytes ?? 0) / 1024)} KB
                        {item.durationSeconds ? ` · ${item.durationSeconds} detik` : ""}
                        {item.width && item.height ? ` · ${item.width}x${item.height}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      {item.processingStatus === "READY" ? (
                        <a
                          href={mediaUrl}
                          download={item.originalFilename ?? `${item.id}.mp4`}
                          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </a>
                      ) : (
                        <span />
                      )}
                      <Button variant="ghost" size="sm" onClick={() => void handleDelete(item.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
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
