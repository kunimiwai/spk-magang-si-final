import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { ArrayMinSize, IsArray, IsNumber, IsOptional, IsString, MaxLength, Min, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { UserRole } from "@prisma/client";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { CriteriaService } from "./criteria.service";

class WeightItemDto {
  @IsString() code!: string;
  @IsNumber() @Min(0) weight!: number;
}
class CreateWeightVersionDto {
  @IsOptional() @IsString() @MaxLength(255) description?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => WeightItemDto) weights!: WeightItemDto[];
}

@Controller("criteria")
@UseGuards(AuthGuard, RolesGuard)
export class CriteriaController {
  constructor(private readonly criteria: CriteriaService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MAHASISWA, UserRole.DPM)
  list() { return this.criteria.list(); }

  @Post("weight-versions")
  @Roles(UserRole.ADMIN)
  createVersion(@Req() request: AuthenticatedRequest, @Body() body: CreateWeightVersionDto) {
    return this.criteria.createWeightVersion(body, request.user!.sub);
  }
}
