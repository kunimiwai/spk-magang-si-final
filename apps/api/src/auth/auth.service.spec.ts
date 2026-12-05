import { HttpException, UnauthorizedException } from "@nestjs/common";
import { scryptSync } from "node:crypto";
import { AuthService } from "./auth.service";
import { UserRole } from "@prisma/client";

describe("AuthService", () => {
  const originalSecret = process.env.JWT_ACCESS_SECRET;
  beforeEach(() => { process.env.JWT_ACCESS_SECRET = "test-secret-with-at-least-32-characters-long"; });
  afterAll(() => {
    if (originalSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
    else process.env.JWT_ACCESS_SECRET = originalSecret;
  });

  it("issues a verifiable token for an active account", async () => {
    const salt = "test-salt";
    const password = "correct-password-123";
    const passwordHash = "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex");
    const prisma = { user: { findUnique: jest.fn().mockResolvedValue({
      id: "user-1", name: "Admin", email: "admin@example.test", role: UserRole.ADMIN,
      isActive: true, passwordHash,
    }) } };
    const service = new AuthService(prisma as any);

    const result = await service.login("ADMIN@example.test", password, "127.0.0.1");
    expect(result.user.email).toBe("admin@example.test");
    expect(service.verify(result.accessToken).sub).toBe("user-1");
    expect(() => service.verify(result.accessToken + ".extra")).toThrow(UnauthorizedException);
  });

  it("limits repeated failed logins by IP and email", async () => {
    const prisma = { user: { findUnique: jest.fn().mockResolvedValue(null) } };
    const service = new AuthService(prisma as any);
    for (let index = 0; index < 10; index++) {
      await expect(service.login("missing@example.test", "wrong-password", "192.0.2.10"))
        .rejects.toBeInstanceOf(UnauthorizedException);
    }
    let blocked: unknown;
    try {
      await service.login("missing@example.test", "wrong-password", "192.0.2.10");
    } catch (error) {
      blocked = error;
    }
    expect(blocked).toBeInstanceOf(HttpException);
    expect((blocked as HttpException).getStatus()).toBe(429);
  });
});
