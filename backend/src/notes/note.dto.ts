import { Transform } from "class-transformer";
import { ArrayMaxSize, IsArray, IsDateString, IsIn, IsOptional, IsString, Length, Matches } from "class-validator";

export class NoteDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @Length(1, 100)
  title: string;

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @Length(1, 2000)
  content: string;

  @IsIn(["NOTE", "REMINDER"])
  kind: "NOTE" | "REMINDER";

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/T.*(Z|[+-]\d{2}:\d{2})$/, {
    message: "dueAt must include a time and time zone.",
  })
  dueAt: string | null;

  @Transform(({ value }) => Array.isArray(value)
    ? [...new Set(value.map(tag => typeof tag === "string" ? tag.trim().toLowerCase() : tag))]
    : value)
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @Length(1, 30, { each: true })
  tags: string[];
}
