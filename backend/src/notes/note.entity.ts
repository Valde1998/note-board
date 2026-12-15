import { Column, CreateDateColumn, Entity, JoinColumn, JoinTable, ManyToMany, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "../auth/user.entity";
import { Tag } from "./tag.entity";

@Entity("notes")
export class Note {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  title: string;

  @Column({ length: 2000 })
  content: string;

  @Column({ length: 8 })
  kind: "NOTE" | "REMINDER";

  @Column({ name: "due_at", type: "timestamptz", nullable: true })
  dueAt: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @Column({ name: "owner_id" })
  ownerId: number;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: "owner_id" })
  owner: User;

  @ManyToMany(() => Tag)
  @JoinTable({
    name: "note_tags",
    joinColumn: { name: "note_id" },
    inverseJoinColumn: { name: "tag_id" },
  })
  tags: Tag[];
}
