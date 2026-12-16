import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository } from "typeorm";
import { Note } from "./note.entity";
import { NoteDto } from "./note.dto";
import { Tag } from "./tag.entity";

@Injectable()
export class NotesService {
  constructor(
    @InjectRepository(Note) private readonly notes: Repository<Note>,
    @InjectRepository(Tag) private readonly tags: Repository<Tag>,
    private readonly database: DataSource,
  ) {}

  private checkId(id: number) {
    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
      throw new BadRequestException("The note id must be a positive 32-bit integer.");
    }
  }

  findAll() {
    return this.notes.find({
      relations: { owner: true, tags: true },
      select: { owner: { id: true, name: true } },
      order: { createdAt: "DESC", id: "DESC", tags: { name: "ASC" } },
    });
  }

  async findOne(id: number) {
    this.checkId(id);
    const note = await this.notes.findOne({
      where: { id },
      relations: { owner: true, tags: true },
      select: { owner: { id: true, name: true } },
      order: { tags: { name: "ASC" } },
    });
    if (!note) throw new NotFoundException("Note not found.");
    return note;
  }

  findTags() {
    return this.tags.find({ order: { name: "ASC" } });
  }

  async save(dto: NoteDto, ownerId: number, id?: number) {
    if (id !== undefined) this.checkId(id);
    const dueAt = dto.kind === "REMINDER" ? new Date(dto.dueAt ?? "") : null;
    if (dueAt && Number.isNaN(dueAt.getTime())) {
      throw new BadRequestException("A reminder needs a valid date and time.");
    }
    const savedId = await this.database.transaction(async manager => {
      const notes = manager.getRepository(Note);
      const note = id === undefined ? notes.create({ ownerId }) : await notes.findOne({
        where: { id }, lock: { mode: "pessimistic_write" },
      });
      if (!note) throw new NotFoundException("Note not found.");
      if (note.ownerId !== ownerId) {
        throw new ForbiddenException("You can only edit your own notes.");
      }
      const tags = manager.getRepository(Tag);
      if (dto.tags.length) await tags.upsert(dto.tags.map(name => ({ name })), ["name"]);
      note.title = dto.title;
      note.content = dto.content;
      note.kind = dto.kind;
      note.dueAt = dueAt;
      note.tags = dto.tags.length ? await tags.findBy({ name: In(dto.tags) }) : [];
      return (await notes.save(note)).id;
    });
    return this.findOne(savedId);
  }

  async remove(id: number, ownerId: number) {
    const note = await this.findOne(id);
    if (note.ownerId !== ownerId) {
      throw new ForbiddenException("You can only delete your own notes.");
    }
    const result = await this.notes.delete({ id, ownerId });
    if (!result.affected) throw new NotFoundException("Note not found.");
  }
}
