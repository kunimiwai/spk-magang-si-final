import { Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module";
import { ApplicationsController } from "./applications.controller";
import { ApplicationsService } from "./applications.service";
import { ProposalController } from "./proposal.controller";
import { ProposalStorageService } from "./proposal-storage.service";

@Module({
  imports: [NotificationsModule],
  controllers: [ApplicationsController, ProposalController],
  providers: [ApplicationsService, ProposalStorageService],
})
export class ApplicationsModule {}
