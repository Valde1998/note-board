import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("users")
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 80 })
  name: string;

  @Column({ unique: true, length: 254 })
  email: string;

  @Column({ length: 160, default: "" })
  bio: string;

  @Column({ name: "password_hash", select: false })
  passwordHash: string;
}
