import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "./auth.service";
import { PrismaService } from "../prisma/prisma.service";

export type AuthenticatedRequest = Request & { user?: ReturnType<AuthService["verify"]> & { name?: string } };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) throw new UnauthorizedException();
    const principal = this.auth.verify(header.slice(7));
    const activeUser = await this.prisma.user.findFirst({
      where: { id: principal.sub, isActive: true },
      select: { id: true, name: true, email: true, role: true },
    });
    if (!activeUser) throw new UnauthorizedException();
    request.user = { ...principal, name: activeUser.name, email: activeUser.email, role: activeUser.role };
    return true;
  }
}
