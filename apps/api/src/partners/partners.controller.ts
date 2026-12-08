import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { IsEnum, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { DataVerification, PartnerAvailability, UserRole } from "@prisma/client";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { PartnersService } from "./partners.service";

class PartnerDto {
  @IsOptional() @IsString() @MaxLength(200) name?: string;
  @IsOptional() @IsString() @MaxLength(100) category?: string;
  @IsOptional() @IsString() @MaxLength(500) address?: string;
  @IsOptional() @IsNumber() @Min(0) distanceKm?: number;
  @IsOptional() @IsNumber() @Min(0.01) @Max(100) minimumGrade?: number;
  @IsOptional() @IsEnum(PartnerAvailability) availability?: PartnerAvailability;
  @IsOptional() @IsEnum(DataVerification) verification?: DataVerification;
  @IsOptional() @IsString() @MaxLength(500) sourceDescription?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(100) scoreDta?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) scorePsi?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) scoreSia?: number;
}

@Controller("partners")
@UseGuards(AuthGuard, RolesGuard)
export class PartnersController {
  constructor(private readonly partners: PartnersService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MAHASISWA, UserRole.DPM)
  list(@Req() request: AuthenticatedRequest, @Query("page", new ParseIntPipe({ optional: true })) page = 1, @Query("status") status = "active", @Query("search") search = "") {
    if (status !== "active" && status !== "archived" && status !== "all") throw new BadRequestException("Filter status mitra tidak valid");
    const isAdmin = request.user!.role === UserRole.ADMIN;
    if (status !== "active" && !isAdmin) throw new ForbiddenException("Arsip mitra hanya dapat dilihat Admin/Prodi");
    if (typeof search !== "string") throw new BadRequestException("Pencarian mitra tidak valid");
    return this.partners.list(page, status, isAdmin, search);
  }

  @Get(":id")
  @Roles(UserRole.ADMIN, UserRole.MAHASISWA, UserRole.DPM)
  get(@Param("id") id: string) { return this.partners.get(id); }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Req() request: AuthenticatedRequest, @Body() body: PartnerDto) {
    return this.partners.create(body, request.user!.sub);
  }

  @Patch(":id")
  @Roles(UserRole.ADMIN)
  update(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: PartnerDto) {
    return this.partners.update(id, body, request.user!.sub);
  }

  @Patch(":id/restore")
  @Roles(UserRole.ADMIN)
  restore(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.partners.restore(id, request.user!.sub);
  }

  @Delete(":id")
  @Roles(UserRole.ADMIN)
  deactivate(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.partners.deactivate(id, request.user!.sub);
  }
}
