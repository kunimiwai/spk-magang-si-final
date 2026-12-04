import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { ArrayMinSize, IsArray, IsIn, IsNumber, IsObject, IsString, Min, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { UserRole } from "@prisma/client";
import { AuthGuard } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { calculateSaw } from "./saw";

class CriterionDto {
  @IsString() code!: string;
  @IsIn(["BENEFIT", "COST"]) type!: "BENEFIT" | "COST";
  @IsNumber() @Min(0) weight!: number;
}
class AlternativeDto {
  @IsString() id!: string;
  @IsObject() values!: Record<string, number>;
}
class SawRequestDto {
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => CriterionDto) criteria!: CriterionDto[];
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => AlternativeDto) alternatives!: AlternativeDto[];
}

@Controller("analysis/saw")
@UseGuards(AuthGuard, RolesGuard)
export class SawController {
  @Post("calculate")
  @Roles(UserRole.ADMIN)
  calculate(@Body() body: SawRequestDto) {
    return calculateSaw(body.criteria, body.alternatives);
  }
}
