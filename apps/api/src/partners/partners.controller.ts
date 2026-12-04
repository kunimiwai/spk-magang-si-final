import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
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
  @IsOptional() @IsNumber() @Min(0) @Max(100) minimumGrade?: number;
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
  list(@Query("page", new ParseIntPipe({ optional: true })) page = 1) {
    return this.partners.list(page);
  }

  @Get(":id")
  @Roles(UserRole.ADMIN, UserRole.MAHASISWA, UserRole.DPM)
  get(@Param("id") id: string) {
    return this.partners.get(id);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: PartnerDto) {
    return this.partners.create(body);
  }

  @Patch(":id")
  @Roles(UserRole.ADMIN)
  update(@Param("id") id: string, @Body() body: PartnerDto) {
    return this.partners.update(id, body);
  }

  @Delete(":id")
  @Roles(UserRole.ADMIN)
  deactivate(@Param("id") id: string) {
    return this.partners.deactivate(id);
  }
}
