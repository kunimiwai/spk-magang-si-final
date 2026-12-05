import { Module } from "@nestjs/common";
import { SawController } from "./saw.controller";
import { ClusteringController } from "./clustering.controller";
import { ClusteringService } from "./clustering.service";

@Module({ controllers: [SawController, ClusteringController], providers: [ClusteringService], exports: [ClusteringService] })
export class AlgorithmsModule {}
