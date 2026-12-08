import { BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { IsEmail, IsEnum, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from "class-validator";
import { UserRole } from "@prisma/client";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { UsersService } from "./users.service";

class UpdateAccountDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(150) name?: string;
  @IsOptional() @IsEmail() @MaxLength(190) email?: string;
  @IsOptional() @IsString() @MinLength(12) @MaxLength(128) password?: string;
  @IsOptional() @Matches(/^\d{8,14}$/) nim?: string;
  @IsOptional() @Matches(/^(DTA|PSI|SIA)$/) interest?: string;
  @IsOptional() @IsInt() @Min(2000) @Max(2099) entryYear?: number;
}

class CreateAccountDto {
  @IsString() @MinLength(1) @MaxLength(150) name!: string;
  @IsEmail() @MaxLength(190) email!: string;
  @IsString() @MinLength(12) @MaxLength(128) password!: string;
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

  @Get("users/dpms")
  @Roles(UserRole.ADMIN)
  listDpms(){return this.users.listDpms();}

  @Get("users")
  @Roles(UserRole.ADMIN)
  listAccounts(@Query("page", new ParseIntPipe({ optional: true })) page = 1, @Query("search") search = "", @Query("role") role = "") {
    return this.users.listAccounts(page,search,role);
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

  @Post("users/import-students")
  @Roles(UserRole.ADMIN)
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }))
  importStudents(@Req() request: AuthenticatedRequest, @UploadedFile() file?: Express.Multer.File) {
    return this.users.importStudents(file, request.user!.sub);
  }

  @Delete("users/:id")
  @Roles(UserRole.ADMIN)
  deactivate(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.users.deactivateAccount(id, request.user!.sub);
  }

  @Get("students")
  @Roles(UserRole.ADMIN)
  listStudents(@Query("page", new ParseIntPipe({ optional: true })) page = 1, @Query("year", new ParseIntPipe({ optional: true })) year?: number, @Query("search") search = "", @Query("transcript") transcript = "all") {
    if (typeof search !== "string" || !["all", "uploaded", "missing"].includes(transcript)) throw new BadRequestException("Filter mahasiswa tidak valid");
    return this.users.listStudents(page, year, search, transcript as "all" | "uploaded" | "missing");
  }

  @Get("students/summary")
  @Roles(UserRole.ADMIN)
  studentSummary() {
    return this.users.studentSummary();
  }

  @Get("admin/students/:id")
  @Roles(UserRole.ADMIN)
  getStudent(@Param("id") id: string) {
    return this.users.getStudent(id);
  }
}
