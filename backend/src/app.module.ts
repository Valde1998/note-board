import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthModule } from "./auth/auth.module";
import { User } from "./auth/user.entity";
import { Note } from "./notes/note.entity";
import { Tag } from "./notes/tag.entity";
import { NotesModule } from "./notes/notes.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: "postgres",
        host: config.getOrThrow<string>("DB_HOST"),
        port: Number(config.getOrThrow("DB_PORT")),
        username: config.getOrThrow<string>("DB_USER"),
        password: config.getOrThrow<string>("DB_PASS"),
        database: config.getOrThrow<string>("DB_NAME"),
        ssl: config.get("DB_SSL") === "true" ? { rejectUnauthorized: true } : false,
        entities: [User, Note, Tag],
        synchronize: false,
      }),
    }),
    AuthModule,
    NotesModule,
  ],
})
export class AppModule {}
