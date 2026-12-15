import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { compare, hash } from "bcryptjs";
import { DataSource } from "typeorm";
import { AppModule } from "./app.module";
import { User } from "./auth/user.entity";
import { Note } from "./notes/note.entity";
import { NotesService } from "./notes/notes.service";

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const database = app.get(DataSource);
    const users = database.getRepository(User);
    const notes = app.get(NotesService);
    for (const name of ["Alice", "Bob"]) {
      const email = name.toLowerCase() + "@example.com";
      let user = await users.findOne({
        where: { email },
        select: { id: true, name: true, email: true, bio: true, passwordHash: true },
      });
      if (!user) {
        user = await users.save(users.create({
          name, email, bio: "", passwordHash: await hash("NoteBoard123!", 12),
        }));
      } else if (!await compare("NoteBoard123!", user.passwordHash)) {
        throw new Error("A demo email already has another password. Use a fresh Note Board database; existing accounts were not changed.");
      }
      const title = name === "Alice" ? "NestJS revision notes" : "Prepare the project presentation";
      if (!await database.getRepository(Note).existsBy({ ownerId: user.id, title })) {
        await notes.save({
          title,
          content: name === "Alice"
            ? "A controller receives the request. A service handles the logic, and a TypeORM repository stores the data."
            : "Practise the flow from the web form to PostgreSQL, and explain the relations with your own words.",
          kind: "NOTE",
          dueAt: null,
          tags: name === "Alice" ? ["study", "nestjs"] : ["study", "planning"],
        }, user.id);
      }
    }
    console.log("Note Board demo accounts and two shared notes are ready. Existing accounts and notes were preserved.");
  } finally {
    await app.close();
  }
}

void seed();
