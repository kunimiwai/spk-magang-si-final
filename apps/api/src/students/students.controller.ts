import { Body, Controller, Get, Put, Req, UseGuards } from "@nestjs/common";
import { IsIn, IsObject } from "class-validator";
import { UserRole } from "@prisma/client";
import { AuthGuard, type AuthenticatedRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { StudentsService } from "./students.service";
import type { Interest } from "./student-subjects";

class UpdateStudentProfileDto {
  @IsIn(["DTA", "PSI", "SIA"]) interest!: Interest;
  @IsObject() relevantGrades!: Record<string, number>;
}

@Controller("students/me")
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.MAHASISWA)
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get()
  get(@Req() request: AuthenticatedRequest) {
    return this.students.getOwnProfile(request.user!.sub);
  }

  @Put()
  update(@Req() request: AuthenticatedRequest, @Body() body: UpdateStudentProfileDto) {
    return this.students.updateOwnProfile(request.user!.sub, body);
  }
}
