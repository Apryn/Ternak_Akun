"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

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
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<MediaResponse>("/media");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load media library");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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
      setMessage("Media asset uploaded and queued for worker inspection.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this media asset permanently?")) return;
    try {
      await apiRequest(`/media/${id}`, { method: "DELETE" });
      setMessage("Media asset deleted.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  return (
    <PageContainer
      title="Media Library & Video Engine"
      description="Upload videos/images (MP4, MOV, WebM, JPEG, PNG, WebP). Heavy FFmpeg inspection runs in BullMQ workers."
      actions={
        data ? (
          <Badge variant={data.ffmpegStatus.ffmpegInstalled ? "success" : "warning"}>
            FFmpeg: {data.ffmpegStatus.mode}
          </Badge>
        ) : null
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upload Media Asset</CardTitle>
          <CardDescription>
            Max 250 MB. SHA-256 checksum verified on upload; source file is never deleted before output validation.
          </CardDescription>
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
              {uploading ? "Uploading..." : "Upload Asset"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Stored Assets ({data?.items.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent>
          {!data || data.items.length === 0 ? (
            <p className="text-xs text-muted-foreground">No media assets uploaded yet.</p>
          ) : (
            <div className="space-y-2">
              {data.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-border/70 p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{item.originalFilename ?? item.id}</span>
                      <Badge variant="muted">{item.assetType}</Badge>
                      <Badge variant={item.processingStatus === "READY" ? "success" : "warning"}>
                        {item.processingStatus}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground">
                      {item.mimeType} · {Math.round((item.sizeBytes ?? 0) / 1024)} KB
                      {item.durationSeconds ? ` · ${item.durationSeconds}s` : ""}
                      {item.width && item.height ? ` · ${item.width}x${item.height}` : ""}
                    </p>
                    {item.processingError ? (
                      <p className="text-amber-300 mt-1">{item.processingError}</p>
                    ) : null}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => void handleDelete(item.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
