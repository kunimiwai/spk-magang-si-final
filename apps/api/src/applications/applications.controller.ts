import { Body, Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { ApplicationStatus, UserRole } from "@prisma/client";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { ApplicationsService } from "./applications.service";

class CreateApplicationDto { @IsString() @MinLength(1) @MaxLength(30) partnerId!: string; }
class ReviewDto {
  @IsEnum(ApplicationStatus) status!: ApplicationStatus;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}
class DecisionDto {
  @IsEnum({ DITERIMA: "DITERIMA", DITOLAK: "DITOLAK" }) decision!: "DITERIMA" | "DITOLAK";
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}
class AssignDpmDto { @IsString() @MinLength(1) @MaxLength(30) dpmUserId!: string; }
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

  @Post(":id/resubmit")
  @Roles(UserRole.MAHASISWA)
  resubmit(@Req() request: AuthenticatedRequest, @Param("id") id: string) { return this.applications.resubmit(request.user!,id); }

  @Post(":id/review")
  @Roles(UserRole.ADMIN)
  review(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: ReviewDto) {
    return this.applications.review(id, body.status, request.user!.sub, body.note);
  }

  @Post(":id/forward")
  @Roles(UserRole.ADMIN)
  forward(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.applications.forward(id, request.user!.sub);
  }

  @Post(":id/partner-decision")
  @Roles(UserRole.ADMIN)
  decision(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: DecisionDto) {
    return this.applications.partnerDecision(id, body.decision, request.user!.sub, body.note);
  }

  @Post(":id/assign-dpm")
  @Roles(UserRole.ADMIN)
  assign(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: AssignDpmDto) {
    return this.applications.assignDpm(id, body.dpmUserId, request.user!.sub);
  }

  @Post(":id/guidance-notes")
  @Roles(UserRole.DPM)
  note(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: GuidanceDto) {
    return this.applications.addGuidanceNote(request.user!, id, body.note);
  }
}
