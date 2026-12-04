import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, UseGuards } from "@nestjs/common";
import { IsEnum, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { DataVerification, PartnerAvailability, UserRole } from "@prisma/client";
import { AuthGuard } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { PartnersService } from "./partners.service";

class CreatePartnerDto {
  @IsString() @MaxLength(200) name!: string;
  @IsOptional() @IsString() @MaxLength(100) category?: string;
  @IsOptional() @IsString() @MaxLength(500) address?: string;
  @IsOptional() @IsNumber() @Min(0) distanceKm?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) minimumGrade?: number;
  @IsOptional() @IsEnum(PartnerAvailability) availability?: PartnerAvailability;
  @IsOptional() @IsEnum(DataVerification) verification?: DataVerification;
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
  create(@Body() body: CreatePartnerDto) {
    return this.partners.create(body);
  }
}
