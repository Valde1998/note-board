import { useState } from "react";
import type { FormEvent } from "react";
import type { Note, NoteInput, NoteKind } from "../lib/types";

function localDate(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function NoteForm({ note, busy, onSave, onCancel }: {
  note: Note | null;
  busy: boolean;
  onSave: (input: NoteInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(note?.title || "");
  const [content, setContent] = useState(note?.content || "");
  const [kind, setKind] = useState<NoteKind>(note?.kind || "NOTE");
  const [dueAt, setDueAt] = useState(localDate(note?.dueAt || null));
  const [tags, setTags] = useState(note?.tags.map((tag) => tag.name).join(", ") || "");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const names = [...new Set(tags.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
    if (names.length > 5 || names.some((name) => name.length > 30)) {
      setError("Use up to 5 tags, with at most 30 characters each.");
      return;
    }
    const date = kind === "REMINDER" ? new Date(dueAt) : null;
    if (date && Number.isNaN(date.getTime())) {
      setError("Choose a valid date and time for your reminder.");
      return;
    }
    await onSave({ title: title.trim(), content: content.trim(), kind, dueAt: date?.toISOString() || null, tags: names });
  }

  return (
    <section className="panel editor">
      <h2>{note ? "Edit note" : "New note"}</h2>
      <p className="muted">Everyone who is logged in can read this. Only you can change it.</p>
      <form onSubmit={submit}>
        <label>Title<input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>Content<textarea required maxLength={2000} rows={7} value={content} onChange={(event) => setContent(event.target.value)} /></label>
        <label>Type<select value={kind} onChange={(event) => setKind(event.target.value as NoteKind)}><option value="NOTE">Note</option><option value="REMINDER">Reminder</option></select></label>
        {kind === "REMINDER" && <label>Due date and time<input type="datetime-local" required value={dueAt} onChange={(event) => setDueAt(event.target.value)} /></label>}
        <label>Tags<input maxLength={170} value={tags} onChange={(event) => setTags(event.target.value)} placeholder="study, ideas, weekend" /></label>
        <p className="muted small">Separate tags with commas. Up to 5 tags, 30 characters each.</p>
        {error && <p role="alert">{error}</p>}
        <div className="actions"><button disabled={busy}>{busy ? "Saving..." : "Save note"}</button><button type="button" className="secondary" disabled={busy} onClick={onCancel}>Cancel</button></div>
      </form>
    </section>
  );
}
