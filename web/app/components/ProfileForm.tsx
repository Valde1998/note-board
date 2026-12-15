import { useState } from "react";
import type { FormEvent } from "react";
import type { ProfileInput, User } from "../lib/types";

export function ProfileForm({ user, busy, onSave }: {
  user: User;
  busy: boolean;
  onSave: (input: ProfileInput) => Promise<void>;
}) {
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio || "");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return onSave({ name: name.trim(), bio: bio.trim() });
  }

  return (
    <section className="panel editor">
      <h2>My profile</h2><p className="muted">{user.email}</p>
      <form onSubmit={submit}>
        <label>Name<input required maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Bio<textarea maxLength={160} rows={3} value={bio} onChange={(event) => setBio(event.target.value)} /></label>
        <p className="muted small">A short introduction, up to 160 characters.</p>
        <button disabled={busy}>{busy ? "Saving..." : "Save profile"}</button>
      </form>
    </section>
  );
}
