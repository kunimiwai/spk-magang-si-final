import { Injectable, UnauthorizedException } from "@nestjs/common";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthPrincipal } from "./auth.types";

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  private verifyPassword(password: string, encoded: string): boolean {
    const [scheme, salt, expectedHex] = encoded.split("$");
    if (scheme !== "scrypt" || !salt || !expectedHex) return false;
    const expected = Buffer.from(expectedHex, "hex");
    const actual = scryptSync(password, salt, expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  private sign(payload: AuthPrincipal): string {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret || secret.length < 32) {
      throw new Error("JWT_ACCESS_SECRET must contain at least 32 characters");
    }
    const now = Math.floor(Date.now() / 1000);
    const body = Buffer.from(JSON.stringify({ ...payload, iat: now, exp: now + 3600 })).toString("base64url");
    const signature = createHmac("sha256", secret).update(body).digest("base64url");
    return body + "." + signature;
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user || !user.isActive || !this.verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException("Email atau kata sandi tidak valid");
    }
    const principal: AuthPrincipal = { sub: user.id, email: user.email, role: user.role };
    return {
      accessToken: this.sign(principal),
      tokenType: "Bearer",
      expiresIn: 3600,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }

  verify(token: string): AuthPrincipal {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret || secret.length < 32) throw new UnauthorizedException();
    const [body, signature] = token.split(".");
    if (!body || !signature) throw new UnauthorizedException();
    const expected = createHmac("sha256", secret).update(body).digest();
    let actual: Buffer;
    try { actual = Buffer.from(signature, "base64url"); } catch { throw new UnauthorizedException(); }
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new UnauthorizedException();
    try {
      const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as AuthPrincipal & { exp?: number };
      if (!parsed.sub || !parsed.email || !parsed.role || !parsed.exp || parsed.exp <= Date.now() / 1000) {
        throw new UnauthorizedException();
      }
      return { sub: parsed.sub, email: parsed.email, role: parsed.role };
    } catch { throw new UnauthorizedException(); }
  }
}
