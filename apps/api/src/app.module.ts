import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module";
import { PartnersModule } from "./partners/partners.module";

@Module({ imports: [PrismaModule, AuthModule, PartnersModule], controllers: [HealthController] })
export class AppModule {}
