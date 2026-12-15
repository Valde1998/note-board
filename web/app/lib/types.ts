export type User = { id: number; name: string; email: string; bio: string };
export type Login = { token: string; user: User };
export type AuthInput = { name?: string; email: string; password: string };
export type ProfileInput = { name: string; bio: string };
export type NoteKind = "NOTE" | "REMINDER";
export type Note = {
  id: number;
  title: string;
  content: string;
  kind: NoteKind;
  dueAt: string | null;
  createdAt: string;
  ownerId: number;
  owner: { id: number; name: string };
  tags: { id: number; name: string }[];
};
export type NoteInput = {
  title: string;
  content: string;
  kind: NoteKind;
  dueAt: string | null;
  tags: string[];
};
