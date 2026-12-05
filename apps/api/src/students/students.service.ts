import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { calculateRelevantGrade, INTERESTS, SUBJECTS, type Interest } from "./student-subjects";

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
    if (!INTERESTS.includes(input.interest)) throw new BadRequestException("Peminatan tidak valid");
    const allowed = new Set(SUBJECTS[input.interest]);
    const entries = Object.entries(input.relevantGrades ?? {});
    if (entries.some(([subject, grade]) => !allowed.has(subject) || !Number.isFinite(grade) || grade < 0 || grade > 4)) {
      throw new BadRequestException("Mata kuliah atau bobot nilai tidak sesuai katalog peminatan");
    }
    if (entries.length === 0) throw new BadRequestException("Isi minimal satu nilai mata kuliah peminatan");
    if (entries.length > 4) throw new BadRequestException("Maksimal empat mata kuliah peminatan");
    const relevantGrade = calculateRelevantGrade(input.relevantGrades ?? {});
    const updated = await this.prisma.studentProfile.update({
      where: { userId },
      data: { interest: input.interest, relevantGrades: input.relevantGrades as object },
    });
    return { ...updated, relevantGrade };
  }
}
