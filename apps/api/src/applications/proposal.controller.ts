import { BadRequestException, Controller, Get, Param, Post, Req, UploadedFile, UseGuards, UseInterceptors, StreamableFile } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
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

  @Get("preview")
  async preview(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    const file = await this.storage.download(request.user!, id);
    if (file.type !== "application/pdf") {
      throw new BadRequestException("Pratinjau hanya tersedia untuk proposal PDF; unduh DOCX untuk membukanya");
    }
    return new StreamableFile(file.stream, {
      type: file.type,
      disposition: 'inline; filename="proposal-' + id + '.pdf"',
    });
  }

  @Get()
  async download(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    const file = await this.storage.download(request.user!, id);
    return new StreamableFile(file.stream, {
      type: file.type,
      disposition: 'attachment; filename="' + file.filename + '"',
    });
  }
}
