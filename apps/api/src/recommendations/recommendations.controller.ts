import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { RecommendationsService } from "./recommendations.service";

@Controller("recommendations")
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.MAHASISWA)
export class RecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}

  @Get("me")
  getMine(@Req() request: AuthenticatedRequest) {
    return this.recommendations.forStudent(request.user!.sub);
  }
}
