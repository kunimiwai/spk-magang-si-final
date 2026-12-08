import { Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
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
  latest() { return this.recommendations.latestAll(); }

  @Post("run-all")
  @Roles(UserRole.ADMIN)
  getAll() {
    return this.recommendations.forAllStudents();
  }
}
