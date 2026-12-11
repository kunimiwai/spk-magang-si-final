import { BadRequestException, Controller, Get, Post, Query, Req, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { RecommendationsService } from "./recommendations.service";

@Controller("recommendations")
@UseGuards(AuthGuard, RolesGuard)
export class RecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}

  @Get("me")
  @Roles(UserRole.MAHASISWA)
  getMine(@Req() request: AuthenticatedRequest) {
    return this.recommendations.forStudent(request.user!.sub);
  }

  @Get("latest")
  @Roles(UserRole.ADMIN)
  latest(@Query("offset") offsetRaw?: string, @Query("limit") limitRaw?: string) {
    if (offsetRaw === undefined && limitRaw === undefined) return this.recommendations.latestAll();
    const offset = Number(offsetRaw ?? 0), limit = Number(limitRaw ?? 20);
    if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 25) throw new BadRequestException("Parameter halaman SAW tidak valid.");
    return this.recommendations.latestAll(offset, limit);
  }

  @Post("run-all/start")
  @Roles(UserRole.ADMIN)
  startAll() { return this.recommendations.startAll(); }

  @Get("run-all/status")
  @Roles(UserRole.ADMIN)
  allStatus() { return this.recommendations.getAllStatus(); }

  @Post("run-all")
  @Roles(UserRole.ADMIN)
  getAll() {
    return this.recommendations.forAllStudents();
  }
}
