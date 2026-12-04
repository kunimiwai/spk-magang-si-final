import { Body, Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { ApplicationStatus, UserRole } from "@prisma/client";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { ApplicationsService } from "./applications.service";

class CreateApplicationDto { @IsString() partnerId!: string; }
class ReviewDto {
  @IsEnum(ApplicationStatus) status!: ApplicationStatus;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}
class DecisionDto {
  @IsEnum({ DITERIMA: "DITERIMA", DITOLAK: "DITOLAK" }) decision!: "DITERIMA" | "DITOLAK";
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}
class AssignDpmDto { @IsString() dpmUserId!: string; }
class GuidanceDto { @IsString() @MinLength(3) @MaxLength(5000) note!: string; }

@Controller("applications")
@UseGuards(AuthGuard, RolesGuard)
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MAHASISWA, UserRole.DPM)
  list(@Req() request: AuthenticatedRequest) { return this.applications.list(request.user!); }

  @Post()
  @Roles(UserRole.MAHASISWA)
  create(@Req() request: AuthenticatedRequest, @Body() body: CreateApplicationDto) {
    return this.applications.create(request.user!, body.partnerId);
  }

  @Post(":id/review")
  @Roles(UserRole.ADMIN)
  review(@Param("id") id: string, @Body() body: ReviewDto) {
    return this.applications.review(id, body.status, body.note);
  }

  @Post(":id/forward")
  @Roles(UserRole.ADMIN)
  forward(@Param("id") id: string) { return this.applications.forward(id); }

  @Post(":id/partner-decision")
  @Roles(UserRole.ADMIN)
  decision(@Param("id") id: string, @Body() body: DecisionDto) {
    return this.applications.partnerDecision(id, body.decision, body.note);
  }

  @Post(":id/assign-dpm")
  @Roles(UserRole.ADMIN)
  assign(@Param("id") id: string, @Body() body: AssignDpmDto) {
    return this.applications.assignDpm(id, body.dpmUserId);
  }

  @Post(":id/guidance-notes")
  @Roles(UserRole.DPM)
  note(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: GuidanceDto) {
    return this.applications.addGuidanceNote(request.user!, id, body.note);
  }
}
