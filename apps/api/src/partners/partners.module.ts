import { Module } from "@nestjs/common";
import { PartnersController } from "./partners.controller";
import { PartnersService } from "./partners.service";
import { AlgorithmsModule } from "../algorithms/algorithms.module";

@Module({ imports: [AlgorithmsModule], controllers: [PartnersController], providers: [PartnersService] })
export class PartnersModule {}
