import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { IsEmail, IsEnum, IsInt, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from "class-validator";
import { UserRole } from "@prisma/client";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { UsersService } from "./users.service";

class UpdateAccountDto {
  @IsOptional() @IsString() @MaxLength(150) name?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MinLength(12) password?: string;
}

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

  @Get("users")
  @Roles(UserRole.ADMIN)
  listAccounts(@Query("page", new ParseIntPipe({ optional: true })) page = 1) {
    return this.users.listAccounts(page);
  }

  @Patch("users/:id")
  @Roles(UserRole.ADMIN)
  updateAccount(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: UpdateAccountDto) {
    return this.users.updateAccount(id, body, request.user!.sub);
  }

  @Post("users")
  @Roles(UserRole.ADMIN)
  createAccount(@Req() request: AuthenticatedRequest, @Body() body: CreateAccountDto) {
    return this.users.createAccount(body, request.user!.sub);
  }

  @Delete("users/:id")
  @Roles(UserRole.ADMIN)
  deactivate(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.users.deactivateAccount(id, request.user!.sub);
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
