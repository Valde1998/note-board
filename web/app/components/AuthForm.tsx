import { useState } from "react";
import type { FormEvent } from "react";
import type { AuthInput } from "../lib/types";

export function AuthForm({ busy, onSubmit }: {
  busy: boolean;
  onSubmit: (mode: "login" | "register", input: AuthInput) => Promise<void>;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit(mode, { ...(mode === "register" ? { name: name.trim() } : {}), email: email.trim(), password });
    setPassword("");
  }

  return (
    <section className="auth panel">
      <h2>{mode === "login" ? "Log in" : "Create account"}</h2>
      <p className="muted">Keep your own notes and discover ideas from others.</p>
      <form onSubmit={submit}>
        {mode === "register" && (
          <label>
            Name
            <input autoComplete="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
        )}
        <label>
          Email
          <input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
            minLength={mode === "register" ? 8 : undefined}
            maxLength={72}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {mode === "register" && <p className="muted small">Use at least 8 characters. Choose a password you do not use elsewhere.</p>}
        <button disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}</button>
      </form>
      <p>
        {mode === "login" ? "New here?" : "Already have an account?"}{" "}
        <button
          type="button"
          className="text-button"
          disabled={busy}
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setPassword("");
          }}
        >
          {mode === "login" ? "Create account" : "Log in"}
        </button>
      </p>
    </section>
  );
}
