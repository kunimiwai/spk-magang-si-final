import { Injectable, NotFoundException } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId }, orderBy: { createdAt: "desc" }, take: 50,
    });
  }

  async markRead(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!notification) throw new NotFoundException("Notifikasi tidak ditemukan");
    return this.prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
  }

  markAllRead(userId: string) {
    return this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
  }

  async notifyUser(userId: string, message: string, target?: string) {
    return this.prisma.notification.create({ data: { userId, message, target } });
  }

  async notifyRole(role: UserRole, message: string, target?: string) {
    const users = await this.prisma.user.findMany({ where: { role, isActive: true }, select: { id: true } });
    if (!users.length) return { count: 0 };
    const result = await this.prisma.notification.createMany({
      data: users.map(user => ({ userId: user.id, message, target })),
    });
    return { count: result.count };
  }
}
