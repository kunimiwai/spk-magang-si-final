import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { IsInt, IsOptional, Max, Min } from "class-validator";
import { UserRole } from "@prisma/client";
import { AuthGuard } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { ClusteringService } from "./clustering.service";

class ClusterDto {
  @IsOptional() @IsInt() @Min(1) @Max(20) clusters = 3;
  @IsOptional() @IsInt() seed = 42;
}

@Controller("analysis/kmeans")
@UseGuards(AuthGuard, RolesGuard)
export class ClusteringController {
  constructor(private readonly clustering: ClusteringService) {}

  @Post("run")
  @Roles(UserRole.ADMIN)
  run(@Body() body: ClusterDto) {
    return this.clustering.run(body.clusters, body.seed);
  }
}
