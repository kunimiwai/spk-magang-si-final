import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { IsInt, IsOptional, Max, Min } from "class-validator";
import { UserRole } from "@prisma/client";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { ClusteringService } from "./clustering.service";

class ClusterDto {
  @IsOptional() @IsInt() @Min(1) @Max(5) clusters = 3;
}

@Controller("analysis/kmeans")
@UseGuards(AuthGuard, RolesGuard)
export class ClusteringController {
  constructor(private readonly clustering: ClusteringService) {}

  @Get("latest")
  @Roles(UserRole.ADMIN)
  latest() {
    return this.clustering.latest();
  }

  @Post("run")
  @Roles(UserRole.ADMIN)
  run(@Req() request: AuthenticatedRequest, @Body() body: ClusterDto) {
    return this.clustering.run(body.clusters, request.user!.sub);
  }
}
