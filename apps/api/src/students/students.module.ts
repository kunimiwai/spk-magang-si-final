import { Module } from "@nestjs/common";
import { StudentDocumentsController } from "./student-documents.controller";
import { StudentsController } from "./students.controller";
import { StudentsService } from "./students.service";
import { TranscriptStorageService } from "./transcript-storage.service";

@Module({
  controllers: [StudentsController, StudentDocumentsController],
  providers: [StudentsService, TranscriptStorageService],
})
export class StudentsModule {}
