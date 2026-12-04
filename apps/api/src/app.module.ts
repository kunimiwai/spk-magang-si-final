import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module";
import { PartnersModule } from "./partners/partners.module";
import { UsersModule } from "./users/users.module";
import { AlgorithmsModule } from "./algorithms/algorithms.module";
import { ApplicationsModule } from "./applications/applications.module";
import { StudentsModule } from "./students/students.module";
import { RecommendationsModule } from "./recommendations/recommendations.module";
import { CriteriaModule } from "./criteria/criteria.module";
import { NotificationsModule } from "./notifications/notifications.module";

@Module({ imports: [PrismaModule, AuthModule, PartnersModule, UsersModule, AlgorithmsModule, ApplicationsModule, StudentsModule, RecommendationsModule, CriteriaModule, NotificationsModule], controllers: [HealthController] })
export class AppModule {}
