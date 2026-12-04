import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class PartnersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(page = 1) {
    const take = 20;
    const skip = (Math.max(1, page) - 1) * take;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.partner.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, skip, take }),
      this.prisma.partner.count({ where: { isActive: true } }),
    ]);
    return { items, page: Math.max(1, page), pageSize: take, total };
  }

  async get(id: string) {
    const partner = await this.prisma.partner.findUnique({ where: { id } });
    if (!partner) throw new NotFoundException("Mitra tidak ditemukan");
    return partner;
  }

  create(input: {
    name: string; category?: string; address?: string; distanceKm?: number;
    minimumGrade?: number; availability?: "TERSEDIA" | "TIDAK_TERSEDIA" | "PERLU_KONFIRMASI";
    verification?: "RESMI" | "SEKUNDER" | "BELUM_ADA";
    scoreDta?: number; scorePsi?: number; scoreSia?: number;
  }) {
    return this.prisma.partner.create({
      data: {
        name: input.name.trim(), category: input.category, address: input.address,
        distanceKm: input.distanceKm, minimumGrade: input.minimumGrade,
        availability: input.availability, verification: input.verification,
        scoreDta: input.scoreDta, scorePsi: input.scorePsi, scoreSia: input.scoreSia,
      },
    });
  }
}
