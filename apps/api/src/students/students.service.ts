import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { calculateRelevantGrade, validateRelevantGrades, type Interest } from "./student-subjects";

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOwnProfile(userId: string) {
    const profile = await this.prisma.studentProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException("Profil mahasiswa tidak ditemukan");
    return { ...profile, relevantGrade: profile.relevantGrades
      ? calculateRelevantGrade(profile.relevantGrades as Record<string, number>) : null };
  }

  async updateOwnProfile(userId: string, input: { interest: Interest; relevantGrades: Record<string, number> }) {
    try { validateRelevantGrades(input.interest, input.relevantGrades ?? {}); }
    catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Nilai mata kuliah tidak valid"); }
    const relevantGrade = calculateRelevantGrade(input.relevantGrades ?? {});
    const updated = await this.prisma.studentProfile.update({
      where: { userId },
      data: { interest: input.interest, relevantGrades: input.relevantGrades as object },
    });
    return { ...updated, relevantGrade };
  }
}
