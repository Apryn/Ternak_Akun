import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { PERMISSIONS } from "@ternak-akun/contracts";
import type { Response } from "express";
import { memoryStorage } from "multer";
import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedPrincipal,
} from "../auth/rbac.boundary";
import { MediaService } from "./media.service";

@ApiTags("Media Library & Video Engine")
@ApiBearerAuth()
@Controller("media")
export class MediaController {
  constructor(@Inject(MediaService) private readonly mediaService: MediaService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.MEDIA_READ)
  @ApiOperation({ summary: "List media assets and local FFmpeg engine status" })
  list(
    @Query("contentPostId") contentPostId?: string,
    @Query("assetType") assetType?: string,
  ) {
    return this.mediaService.listMedia({ contentPostId, assetType });
  }

  @Post("upload")
  @RequirePermissions(PERMISSIONS.MEDIA_WRITE)
  @ApiConsumes("multipart/form-data")
  @ApiOperation({ summary: "Upload video or image asset (heavy FFmpeg inspection runs in worker)" })
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 250 * 1024 * 1024 },
    }),
  )
  upload(
    @CurrentUser() actor: AuthenticatedPrincipal,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body("contentPostId") contentPostId?: string,
  ) {
    return this.mediaService.uploadFile(actor, file, contentPostId || undefined);
  }

  @Get(":id/download")
  @RequirePermissions(PERMISSIONS.MEDIA_READ)
  @ApiOperation({ summary: "Download/stream media asset with authenticated access control" })
  async download(@Param("id") id: string, @Res() res: Response) {
    const { asset, filePath } = await this.mediaService.getAssetForDownload(id);
    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${(asset.originalFilename || asset.id).replace(/"/g, "")}"`,
    );
    res.sendFile(filePath);
  }

  @Delete(":id")
  @RequirePermissions(PERMISSIONS.MEDIA_WRITE)
  @ApiOperation({ summary: "Delete media asset (enforces ownership or admin role)" })
  remove(@CurrentUser() actor: AuthenticatedPrincipal, @Param("id") id: string) {
    return this.mediaService.deleteAsset(actor, id);
  }
}
