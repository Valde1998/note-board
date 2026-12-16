"use client";

import { useState } from "react";
import { AuthForm } from "./components/AuthForm";
import { NoteForm } from "./components/NoteForm";
import { ProfileForm } from "./components/ProfileForm";
import { ApiError, request } from "./lib/api";
import type { AuthInput, Login, Note, NoteInput, ProfileInput, User } from "./lib/types";

export default function Home() {
  const [login, setLogin] = useState<Login | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [selected, setSelected] = useState<Note | null>(null);
  const [view, setView] = useState<"notes" | "detail" | "editor" | "profile">("notes");
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState("");
  const [mine, setMine] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function logOut() {
    setLogin(null);
    setNotes([]);
    setSelected(null);
    setView("notes");
    setSearch("");
    setTag("");
    setMine(false);
    setConfirmDelete(false);
    setMessage("");
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        logOut();
      }
      setMessage(error instanceof Error ? error.message : "The request failed.");
    } finally {
      setBusy(false);
    }
  }

  function updateNotes(list: Note[]) {
    setNotes(list);
    setTag((current) => list.some((note) => note.tags.some((item) => item.name === current)) ? current : "");
  }

  async function loadNotes(token: string) {
    updateNotes(await request<Note[]>("/notes", "GET", token));
  }

  function authenticate(mode: "login" | "register", input: AuthInput) {
    return run(async () => {
      const result = await request<Login>(`/auth/${mode}`, "POST", undefined, input);
      setLogin(result);
      setView("notes");
      await loadNotes(result.token);
    });
  }

  function openNote(note: Note) {
    if (!login) return;
    return run(async () => {
      setSelected(await request<Note>(`/notes/${note.id}`, "GET", login.token));
      setConfirmDelete(false);
      setView("detail");
    });
  }

  function saveNote(input: NoteInput) {
    if (!login) return Promise.resolve();
    return run(async () => {
      const saved = await request<Note>(
        selected ? `/notes/${selected.id}` : "/notes",
        selected ? "PUT" : "POST", login.token, input,
      );
      if (selected) {
        updateNotes(notes.map((note) => note.id === saved.id ? saved : note));
      } else {
        updateNotes([saved, ...notes]);
      }
      setSelected(saved);
      setConfirmDelete(false);
      setView("detail");
      setMessage("Note saved.");
    });
  }

  function deleteNote() {
    if (!login || !selected) return;
    return run(async () => {
      await request<void>(`/notes/${selected.id}`, "DELETE", login.token);
      updateNotes(notes.filter((note) => note.id !== selected.id));
      setSelected(null);
      setConfirmDelete(false);
      setView("notes");
      setMessage("Note deleted.");
    });
  }

  function saveProfile(input: ProfileInput) {
    if (!login) return Promise.resolve();
    return run(async () => {
      const user = await request<User>("/auth/me", "PUT", login.token, input);
      setLogin({ ...login, user });
      await loadNotes(login.token);
      setMessage("Profile updated.");
    });
  }

  const tagNames = [...new Set(notes.flatMap((note) => note.tags.map((item) => item.name)))].sort();
  const shown = notes.filter((note) =>
    (!mine || note.ownerId === login?.user.id) &&
    (!tag || note.tags.some((item) => item.name === tag)) &&
    `${note.title} ${note.content}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <div className="brand">
            <h1>Note Board</h1>
            <p>Keep a thought. Share a plan.</p>
          </div>
          {login && (
            <>
              <nav className="header-nav" aria-label="Main navigation">
                <button
                  className="nav-button"
                  aria-current={view === "notes" || view === "detail" || (view === "editor" && selected) ? "page" : undefined}
                  disabled={busy}
                  onClick={() => { setView("notes"); setConfirmDelete(false); setMessage(""); }}
                >
                  Notes
                </button>
                <button
                  className="nav-button"
                  aria-current={view === "profile" ? "page" : undefined}
                  disabled={busy}
                  onClick={() => { setView("profile"); setConfirmDelete(false); setMessage(""); }}
                >
                  My profile
                </button>
                <button
                  aria-current={view === "editor" && !selected ? "page" : undefined}
                  disabled={busy}
                  onClick={() => { setSelected(null); setView("editor"); setConfirmDelete(false); setMessage(""); }}
                >
                  New note
                </button>
              </nav>
              <div className="account">
                <span className="signed-in"><span>Signed in as</span><strong>{login.user.name}</strong></span>
                <button className="secondary" disabled={busy} onClick={logOut}>Log out</button>
              </div>
            </>
          )}
        </div>
      </header>
      <main>
        <p className="status" role="status" aria-live="polite">{message}</p>
        {!login ? <AuthForm busy={busy} onSubmit={authenticate} /> : (
          <>
            {view === "notes" && (
              <section aria-labelledby="notes-heading">
                <div className="toolbar"><div><h2 id="notes-heading">Shared notes</h2><p className="muted">Read everyone's notes, and manage your own.</p></div>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => run(async () => {
                      await loadNotes(login.token);
                      setMessage("Notes refreshed.");
                    })}
                  >
                    Refresh
                  </button>
                </div>
                <div className="filters panel">
                  <label>
                    Search
                    <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title or content" />
                  </label>
                  <label>
                    Tag
                    <select value={tag} onChange={(event) => setTag(event.target.value)}>
                      <option value="">All tags</option>
                      {tagNames.map((name) => <option key={name}>{name}</option>)}
                    </select>
                  </label>
                  <label className="checkbox"><input type="checkbox" checked={mine} onChange={(event) => setMine(event.target.checked)} />My notes only</label>
                </div>
                <p className="muted">{shown.length} {shown.length === 1 ? "note" : "notes"}</p>
                {shown.length === 0 && <div className="panel empty"><h3>No notes found</h3><p>Create a note or change your filters.</p></div>}
                <div className="note-grid">{shown.map((note) => (
                  <article className="note-card panel" key={note.id}>
                    <span className="kind">{note.kind === "REMINDER" ? "Reminder" : "Note"}</span>
                    <h3>{note.title}</h3><p className="preview">{note.content}</p>
                    <NoteTags note={note} />
                    {note.kind === "REMINDER" && note.dueAt && <p className="muted">Due {new Date(note.dueAt).toLocaleString()}</p>}
                    <div className="toolbar card-footer">
                      <span className="muted">By {note.owner.name}</span>
                      <button className="secondary" disabled={busy} onClick={() => openNote(note)}>
                        Open note
                      </button>
                    </div>
                  </article>
                ))}</div>
              </section>
            )}
            {view === "editor" && (
              <NoteForm
                key={selected?.id ?? "new"}
                note={selected}
                busy={busy}
                onSave={saveNote}
                onCancel={() => setView(selected ? "detail" : "notes")}
              />
            )}
            {view === "profile" && <ProfileForm user={login.user} busy={busy} onSave={saveProfile} />}
            {view === "detail" && selected && (
              <article className="panel detail">
                <button className="secondary" disabled={busy} onClick={() => { setView("notes"); setConfirmDelete(false); }}>Back to notes</button>
                <p className="kind">{selected.kind === "REMINDER" ? "Reminder" : "Note"}</p>
                <h2>{selected.title}</h2><p className="muted">By {selected.owner.name}</p>
                {selected.kind === "REMINDER" && selected.dueAt && <p>Due <time dateTime={selected.dueAt}>{new Date(selected.dueAt).toLocaleString()}</time></p>}
                <p className="note-content">{selected.content}</p><NoteTags note={selected} />
                {selected.ownerId === login.user.id && (
                  <div className="owner-actions">
                    <div className="actions">
                      <button disabled={busy} onClick={() => setView("editor")}>Edit note</button>
                      <button className="danger" disabled={busy} onClick={() => setConfirmDelete(true)}>Delete note</button>
                    </div>
                    {confirmDelete && (
                      <div className="confirm-box" role="alert">
                        <p>Delete “{selected.title}”? This cannot be undone.</p>
                        <div className="actions">
                          <button className="danger" disabled={busy} onClick={deleteNote}>Confirm delete</button>
                          <button className="secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Keep note</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            )}
          </>
        )}
        <footer>Note Board · Notes are shared with everyone who is logged in.</footer>
      </main>
    </>
  );
}

function NoteTags({ note }: { note: Note }) {
  return <div className="tags">{note.tags.map((tag) => <span key={tag.id}>{tag.name}</span>)}</div>;
}
