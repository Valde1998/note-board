import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import type { AuthRequest } from "../auth/auth.guard";
import { NoteDto } from "./note.dto";
import { NotesService } from "./notes.service";

@Controller("notes")
@UseGuards(AuthGuard)
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  findAll() {
    return this.notes.findAll();
  }

  @Get(":id")
  findOne(@Param("id", ParseIntPipe) id: number) {
    return this.notes.findOne(id);
  }

  @Post()
  create(@Body() dto: NoteDto, @Req() request: AuthRequest) {
    return this.notes.save(dto, request.userId);
  }

  @Put(":id")
  update(@Param("id", ParseIntPipe) id: number, @Body() dto: NoteDto, @Req() request: AuthRequest) {
    return this.notes.save(dto, request.userId, id);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@Param("id", ParseIntPipe) id: number, @Req() request: AuthRequest) {
    return this.notes.remove(id, request.userId);
  }
}

@Controller("tags")
@UseGuards(AuthGuard)
export class TagsController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  findAll() {
    return this.notes.findTags();
  }
}
