import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, UseGuards } from "@nestjs/common";
import { IsEmail, IsEnum, IsInt, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from "class-validator";
import { UserRole } from "@prisma/client";
import { AuthGuard } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { UsersService } from "./users.service";

class CreateAccountDto {
  @IsString() @MaxLength(150) name!: string;
  @IsEmail() email!: string;
  @IsString() @MinLength(12) password!: string;
  @IsEnum(UserRole) role!: UserRole;
  @IsOptional() @IsString() @MaxLength(30) nim?: string;
  @IsOptional() @Matches(/^(DTA|PSI|SIA)$/) interest?: string;
  @IsOptional() @IsInt() @Min(2000) entryYear?: number;
  @IsOptional() @IsString() @MaxLength(30) nidn?: string;
}

@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post("users")
  @Roles(UserRole.ADMIN)
  createAccount(@Body() body: CreateAccountDto) {
    return this.users.createAccount(body);
  }

  @Get("students")
  @Roles(UserRole.ADMIN, UserRole.DPM)
  listStudents(@Query("page", new ParseIntPipe({ optional: true })) page = 1) {
    return this.users.listStudents(page);
  }

  @Get("students/:id")
  @Roles(UserRole.ADMIN, UserRole.DPM)
  getStudent(@Param("id") id: string) {
    return this.users.getStudent(id);
  }
}
