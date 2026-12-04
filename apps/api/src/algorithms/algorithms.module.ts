import { Module } from "@nestjs/common";
import { SawController } from "./saw.controller";

@Module({ controllers: [SawController] })
export class AlgorithmsModule {}
