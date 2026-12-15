import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthModule } from "../auth/auth.module";
import { Note } from "./note.entity";
import { NotesController, TagsController } from "./notes.controller";
import { NotesService } from "./notes.service";
import { Tag } from "./tag.entity";

@Module({
  imports: [TypeOrmModule.forFeature([Note, Tag]), AuthModule],
  controllers: [NotesController, TagsController],
  providers: [NotesService],
})
export class NotesModule {}
