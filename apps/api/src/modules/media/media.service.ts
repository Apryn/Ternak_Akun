import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { sha256Hex } from "@ternak-akun/config";
import { QUEUE_NAMES } from "@ternak-akun/contracts";
import {
  detectFfmpegBinaries,
  LocalDiskObjectStorageAdapter,
} from "@ternak-akun/media-engine";
import crypto from "node:crypto";
import path from "node:path";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedPrincipal } from "../auth/rbac.boundary";
import { DatabaseService } from "../database/database.service";
import { QueueService } from "../queue/queue.service";

const ALLOWED_VIDEO_MIMES = new Set(["video/mp4", "video/quicktime", "video/webm"]);
const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB

@Injectable()
export class MediaService {
  private readonly storage: LocalDiskObjectStorageAdapter;

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(QueueService) private readonly queueService: QueueService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {
    this.storage = new LocalDiskObjectStorageAdapter(
      path.resolve(process.cwd(), "storage", "uploads"),
    );
  }

  public getStorageAdapter(): LocalDiskObjectStorageAdapter {
    return this.storage;
  }

  async listMedia(query: { contentPostId?: string; assetType?: string }) {
    const [items, binaries] = await Promise.all([
      this.database.client.mediaAsset.findMany({
        where: {
          ...(query.contentPostId ? { contentPostId: query.contentPostId } : {}),
          ...(query.assetType ? { assetType: query.assetType as never } : {}),
        },
        include: {
          contentPost: { select: { id: true, title: true } },
          uploadedBy: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      detectFfmpegBinaries(),
    ]);

    return {
      ffmpegStatus: {
        ffmpegInstalled: binaries.ffmpeg,
        ffprobeInstalled: binaries.ffprobe,
        mode: binaries.ffmpeg && binaries.ffprobe ? "FULL_FFMPEG" : "FALLBACK_METADATA_ONLY",
      },
      items: items.map((m) => ({
        ...m,
        sizeBytes: m.sizeBytes !== null ? Number(m.sizeBytes) : null,
      })),
    };
  }

  async uploadFile(
    actor: AuthenticatedPrincipal,
    file: Express.Multer.File | undefined,
    contentPostId?: string,
  ) {
    if (!file) {
      throw new BadRequestException("Media file is required");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException("File exceeds 250 MB upload limit");
    }

    const isVideo = ALLOWED_VIDEO_MIMES.has(file.mimetype);
    const isImage = ALLOWED_IMAGE_MIMES.has(file.mimetype);
    if (!isVideo && !isImage) {
      throw new BadRequestException(
        `Unsupported MIME type "${file.mimetype}". Allowed: MP4, MOV, WebM, JPEG, PNG, WebP.`,
      );
    }

    if (contentPostId) {
      const post = await this.database.client.contentPost.findUnique({
        where: { id: contentPostId },
      });
      if (!post) throw new NotFoundException("Linked content post not found");
    }

    const ext = path.extname(file.originalname || "").replace(/[^a-zA-Z0-9.]/g, "").slice(0, 10) || (isVideo ? ".mp4" : ".png");
    const safeId = crypto.randomUUID();
    const storageKey = `${isVideo ? "videos" : "images"}/${safeId}${ext}`;
    const checksumSha256 = sha256Hex(file.buffer);

    await this.storage.putObject(storageKey, file.buffer, file.mimetype);

    const created = await this.database.client.mediaAsset.create({
      data: {
        contentPostId: contentPostId ?? null,
        uploadedById: actor.userId,
        assetType: isVideo ? "VIDEO" : "IMAGE",
        originalFilename: file.originalname?.slice(0, 255) ?? `${safeId}${ext}`,
        storageBucket: "local-disk",
        storageKey,
        mimeType: file.mimetype,
        sizeBytes: BigInt(file.size),
        checksumSha256,
        processingStatus: isVideo ? "UPLOADED" : "READY",
      },
    });

    if (isVideo) {
      const queue = this.queueService.getQueue(QUEUE_NAMES.MEDIA_PROCESSING);
      await queue.add(
        "media.inspect",
        {
          mediaAssetId: created.id,
          storageKey,
          localFilePath: this.storage.resolveLocalPath(storageKey),
        },
        { jobId: `media-inspect__${created.id}` },
      );
    }

    await this.audit.record({
      actorUserId: actor.userId,
      action: "media.uploaded",
      resourceType: "media_asset",
      resourceId: created.id,
      metadata: {
        assetType: created.assetType,
        mimeType: created.mimeType,
        sizeBytes: file.size,
      },
    });

    return {
      ...created,
      sizeBytes: Number(created.sizeBytes ?? 0),
    };
  }

  async getAssetForDownload(id: string) {
    const asset = await this.database.client.mediaAsset.findUnique({ where: { id } });
    if (!asset) throw new NotFoundException("Media asset not found");
    return {
      asset,
      filePath: this.storage.resolveLocalPath(asset.storageKey),
    };
  }

  async deleteAsset(actor: AuthenticatedPrincipal, id: string) {
    const asset = await this.database.client.mediaAsset.findUnique({ where: { id } });
    if (!asset) throw new NotFoundException("Media asset not found");

    const isAdmin = actor.roles.includes("SUPER_ADMIN") || actor.roles.includes("ADMIN");
    if (!isAdmin && asset.uploadedById && asset.uploadedById !== actor.userId) {
      throw new ForbiddenException("You can only delete media assets that you uploaded");
    }

    await this.storage.deleteObject(asset.storageKey);
    if (asset.thumbnailKey) {
      await this.storage.deleteObject(asset.thumbnailKey);
    }
    await this.database.client.mediaAsset.delete({ where: { id } });

    await this.audit.record({
      actorUserId: actor.userId,
      action: "media.deleted",
      resourceType: "media_asset",
      resourceId: id,
      metadata: { storageKey: asset.storageKey },
    });

    return { deleted: true };
  }
}
