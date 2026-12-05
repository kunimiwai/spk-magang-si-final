import { HttpException, HttpStatus, Injectable, UnauthorizedException } from "@nestjs/common";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthPrincipal } from "./auth.types";

type Attempt = { count: number; resetAt: number };

@Injectable()
export class AuthService {
  private readonly attempts = new Map<string, Attempt>();
  private readonly dummyHash: string;

  constructor(private readonly prisma: PrismaService) {
    const salt = randomBytes(16).toString("hex");
    this.dummyHash = "scrypt$" + salt + "$" + scryptSync("not-a-real-password", salt, 64).toString("hex");
  }

  private verifyPassword(password: string, encoded: string): boolean {
    const [scheme, salt, expectedHex] = encoded.split("$");
    if (scheme !== "scrypt" || !salt || !expectedHex) return false;
    const expected = Buffer.from(expectedHex, "hex");
    if (expected.length !== 64) return false;
    const actual = scryptSync(password, salt, expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  private checkAttempt(key: string, limit: number, now: number) {
    const attempt = this.attempts.get(key);
    if (!attempt) return;
    if (attempt.resetAt <= now) {
      this.attempts.delete(key);
      return;
    }
    if (attempt.count >= limit) throw new HttpException("Terlalu banyak percobaan login. Coba lagi setelah 15 menit.", HttpStatus.TOO_MANY_REQUESTS);
  }

  private recordFailure(keys: string[], now: number) {
    for (const key of keys) {
      const current = this.attempts.get(key);
      if (!current || current.resetAt <= now) this.attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
      else current.count++;
    }
    if (this.attempts.size > 10000) {
      for (const [key, value] of this.attempts) if (value.resetAt <= now) this.attempts.delete(key);
      while (this.attempts.size > 10000) this.attempts.delete(this.attempts.keys().next().value as string);
    }
  }

  private clearAttempts(keys: string[]) {
    for (const key of keys) this.attempts.delete(key);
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

  async login(email: string, password: string, clientIp = "unknown") {
    const normalizedEmail = email.trim().toLowerCase();
    const keys = ["ip:" + (clientIp || "unknown"), "email:" + normalizedEmail];
    const now = Date.now();
    this.checkAttempt(keys[0], 300, now);
    this.checkAttempt(keys[1], 10, now);

    const user = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    const validPassword = this.verifyPassword(password, user?.passwordHash ?? this.dummyHash);
    if (!user || !user.isActive || !validPassword) {
      this.recordFailure(keys, now);
      throw new UnauthorizedException("Email atau kata sandi tidak valid");
    }
    this.clearAttempts(keys);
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
    const parts = token.split(".");
    if (parts.length !== 2) throw new UnauthorizedException();
    const [body, signature] = parts;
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
