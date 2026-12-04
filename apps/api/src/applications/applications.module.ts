import { Module } from "@nestjs/common";
import { ApplicationsController } from "./applications.controller";
import { ApplicationsService } from "./applications.service";
import { ProposalController } from "./proposal.controller";
import { ProposalStorageService } from "./proposal-storage.service";

@Module({
  controllers: [ApplicationsController, ProposalController],
  providers: [ApplicationsService, ProposalStorageService],
})
export class ApplicationsModule {}
