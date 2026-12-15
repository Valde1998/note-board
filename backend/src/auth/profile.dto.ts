import { Transform } from "class-transformer";
import { IsString, Length, MaxLength } from "class-validator";

export class ProfileDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @Length(1, 80)
  name: string;

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MaxLength(160)
  bio: string;
}
