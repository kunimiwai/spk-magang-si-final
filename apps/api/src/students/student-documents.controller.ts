import { Controller, Get, Param, Post, Req, UploadedFile, UseGuards, UseInterceptors, StreamableFile } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { UserRole } from "@prisma/client";
import { TranscriptStorageService } from "./transcript-storage.service";

@Controller("students")
@UseGuards(AuthGuard, RolesGuard)
export class StudentDocumentsController {
  constructor(private readonly storage: TranscriptStorageService) {}

  @Post("me/transcript")
  @Roles(UserRole.MAHASISWA)
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }))
  upload(@Req() request: AuthenticatedRequest, @UploadedFile() file?: Express.Multer.File) {
    return this.storage.upload(request.user!, file);
  }

  @Get("me/transcript")
  @Roles(UserRole.MAHASISWA)
  async downloadMine(@Req() request: AuthenticatedRequest) {
    const file = await this.storage.download(request.user!);
    return new StreamableFile(file.stream, { type: file.type, disposition: 'attachment; filename="' + file.filename + '"' });
  }

  @Get(":id/transcript")
  @Roles(UserRole.ADMIN)
  async downloadStudent(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    const file = await this.storage.download(request.user!, id);
    return new StreamableFile(file.stream, { type: file.type, disposition: 'attachment; filename="' + file.filename + '"' });
  }
}
