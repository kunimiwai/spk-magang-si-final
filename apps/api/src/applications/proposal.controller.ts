import { Controller, Get, Param, Post, Req, UploadedFile, UseGuards, UseInterceptors, StreamableFile, Header } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { memoryStorage } from "multer";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { ProposalStorageService } from "./proposal-storage.service";

@Controller("applications/:id/proposal")
@UseGuards(AuthGuard)
export class ProposalController {
  constructor(private readonly storage: ProposalStorageService) {}

  @Post()
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }))
  upload(@Req() request: AuthenticatedRequest, @Param("id") id: string, @UploadedFile() file?: Express.Multer.File) {
    return this.storage.upload(request.user!, id, file);
  }

  @Get()
  @Header("Content-Type", "application/pdf")
  async download(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    const file = await this.storage.download(request.user!, id);
    return new StreamableFile(file.stream, {
      type: "application/pdf",
      disposition: 'attachment; filename="' + file.filename + '"',
    });
  }
}
