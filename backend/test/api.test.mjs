import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { after, before, test } from "node:test";
import pg from "pg";
import { JwtService } from "@nestjs/jwt";

if (process.env.ALLOW_TESTS !== "true"
    || !/^[a-z0-9_]+_test$/.test(process.env.DB_NAME ?? "")) {
  throw new Error("Tests require ALLOW_TESTS=true and a dedicated DB_NAME ending in _test.");
}

const port = Number(process.env.PORT ?? 4201);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
const baseUrl = "http://127.0.0.1:" + port;
const database = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : false,
});
const suffix = randomUUID().slice(0, 8);
const password = "TestBoard123!";
const tagNames = ["qa-" + suffix + "-study", "qa-" + suffix + "-work"];
const createdUserIds = [];
let server;
let alice;
let bob;
let noteId;
let bobNoteId;
let sharedTagId;

async function startServer() {
  let portInUse = false;
  try {
    await fetch(baseUrl + "/notes", { signal: AbortSignal.timeout(1000) });
    portInUse = true;
  } catch {}
  if (portInUse) throw new Error("Test API port is already in use: " + port);

  server = spawn(process.execPath, ["dist/main.js"], {
    env: { ...process.env, PORT: String(port) },
    stdio: "ignore",
    windowsHide: true,
  });
  for (let attempt = 0; attempt < 80; attempt++) {
    if (server.exitCode !== null) throw new Error("Test API exited before it was ready.");
    try {
      const response = await fetch(baseUrl + "/notes", { signal: AbortSignal.timeout(1000) });
      if (response.status === 401) return;
    } catch {}
    await delay(250);
  }
  throw new Error("Test API did not start.");
}

async function stopServer() {
  if (server && server.exitCode === null) {
    const exited = once(server, "exit");
    server.kill();
    await exited;
  }
}

async function request(path, method = "GET", token, body) {
  const response = await fetch(baseUrl + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  return { status: response.status, body: response.status === 204 ? null : await response.json() };
}

function noteInput(changes = {}) {
  return {
    title: "Test note " + suffix,
    content: "A short note for the isolated API test.",
    kind: "NOTE",
    dueAt: null,
    tags: [],
    ...changes,
  };
}

before(async () => {
  const connected = await database.query("SELECT current_database() AS name");
  assert.equal(connected.rows[0].name, process.env.DB_NAME);
  await startServer();
  for (const name of ["Alice", "Bob"]) {
    const result = await request("/auth/register", "POST", undefined, {
      name: " " + name + " ",
      email: " " + name.toUpperCase() + "-" + suffix + "@EXAMPLE.COM ",
      password,
    });
    if (result.status === 201) createdUserIds.push(result.body.user.id);
    assert.equal(result.status, 201);
    assert.equal(result.body.user.name, name);
    assert.equal(result.body.user.email, name.toLowerCase() + "-" + suffix + "@example.com");
    assert.equal(result.body.user.bio, "");
    assert.deepEqual(Object.keys(result.body.user).sort(), ["bio", "email", "id", "name"]);
    assert.equal(typeof result.body.token, "string");
    if (name === "Alice") alice = result.body;
    else bob = result.body;
  }
});

after(async () => {
  try {
    await stopServer();
    if (createdUserIds.length) {
      await database.query("DELETE FROM notes WHERE owner_id = ANY($1::int[])", [createdUserIds]);
      await database.query("DELETE FROM users WHERE id = ANY($1::int[])", [createdUserIds]);
    }
    await database.query("DELETE FROM tags WHERE name = ANY($1::text[])", [tagNames]);
  } finally {
    await database.end();
  }
});

test("authentication, registration and own profile", async () => {
  for (const path of ["/notes", "/tags", "/auth/me"]) {
    assert.equal((await request(path)).status, 401);
  }
  assert.equal((await request("/notes", "GET", "invalid-token")).status, 401);
  const jwt = new JwtService({ secret: process.env.JWT_SECRET });
  const expired = jwt.sign({ sub: alice.user.id }, { expiresIn: -1 });
  const missingUser = jwt.sign({ sub: 2147483647 });
  assert.equal((await request("/notes", "GET", expired)).status, 401);
  assert.equal((await request("/notes", "GET", missingUser)).status, 401);

  const invalidRegistrations = [
    { name: " ", email: "new-" + suffix + "@example.com", password },
    { name: "New", email: "invalid", password },
    { name: "New", email: "new-" + suffix + "@example.com", password: "short" },
    { name: "New", email: "new-" + suffix + "@example.com", password: "å".repeat(37) },
  ];
  for (const input of invalidRegistrations) {
    assert.equal((await request("/auth/register", "POST", undefined, input)).status, 400);
  }
  assert.equal((await request("/auth/register", "POST", undefined, {
    name: "Duplicate", email: alice.user.email.toUpperCase(), password,
  })).status, 409);
  assert.equal((await request("/auth/login", "POST", undefined, {
    email: alice.user.email, password: "wrong",
  })).status, 401);
  const login = await request("/auth/login", "POST", undefined, {
    email: " " + alice.user.email.toUpperCase() + " ", password,
  });
  assert.equal(login.status, 200);
  assert.deepEqual(login.body.user, alice.user);
  const stored = await database.query("SELECT password_hash FROM users WHERE id = $1", [alice.user.id]);
  assert.match(stored.rows[0].password_hash, /^\$2[aby]\$/);
  assert.notEqual(stored.rows[0].password_hash, password);

  assert.equal((await request("/auth/me", "PUT", alice.token, {
    name: "Alice", bio: "", userId: bob.user.id,
  })).status, 400);
  assert.equal((await request("/auth/me", "PUT", alice.token, {
    name: " ", bio: "",
  })).status, 400);
  assert.equal((await request("/auth/me", "PUT", alice.token, {
    name: "Alice", bio: "x".repeat(161),
  })).status, 400);
  const profile = await request("/auth/me", "PUT", alice.token, {
    name: " Alice Updated ", bio: " Learning NestJS. ",
  });
  assert.equal(profile.status, 200);
  assert.deepEqual(profile.body, { ...alice.user, name: "Alice Updated", bio: "Learning NestJS." });
  assert.deepEqual((await request("/auth/me", "GET", bob.token)).body, bob.user);
});

test("validated notes, shared reading and many-to-many tags", async () => {
  const before = await database.query("SELECT count(*)::int AS total FROM notes");
  const invalidNotes = [
    { title: " " },
    { title: "x".repeat(101) },
    { content: "" },
    { content: "x".repeat(2001) },
    { kind: "EVENT" },
    { kind: "REMINDER", dueAt: null },
    { kind: "REMINDER", dueAt: "2027-02-30T14:00:00Z" },
    { kind: "REMINDER", dueAt: "2027-01-06T14:00:00" },
    { tags: ["1", "2", "3", "4", "5", "6"] },
    { tags: [" "] },
    { tags: ["x".repeat(31)] },
    { tags: [7] },
    { tags: "study" },
    { ownerId: bob.user.id },
    { userId: bob.user.id },
  ];
  for (const change of invalidNotes) {
    assert.equal((await request("/notes", "POST", alice.token, noteInput(change))).status, 400);
  }
  const after = await database.query("SELECT count(*)::int AS total FROM notes");
  assert.equal(after.rows[0].total, before.rows[0].total);

  const created = await request("/notes", "POST", alice.token, noteInput({
    title: "  Shared note " + suffix + "  ",
    tags: ["  " + tagNames[0].toUpperCase() + " ", tagNames[0], tagNames[1]],
  }));
  assert.equal(created.status, 201);
  noteId = created.body.id;
  assert.equal(created.body.title, "Shared note " + suffix);
  assert.equal(created.body.ownerId, alice.user.id);
  assert.deepEqual(created.body.owner, { id: alice.user.id, name: "Alice Updated" });
  assert.equal(created.body.dueAt, null);
  assert.equal(created.body.kind, "NOTE");
  assert.ok(Number.isFinite(Date.parse(created.body.createdAt)));
  assert.deepEqual(created.body.tags.map(tag => tag.name).sort(), tagNames.toSorted());
  sharedTagId = created.body.tags.find(tag => tag.name === tagNames[0]).id;
  const visible = await request("/notes/" + noteId, "GET", bob.token);
  assert.equal(visible.status, 200);
  assert.deepEqual(visible.body, created.body);
  const list = await request("/notes", "GET", bob.token);
  assert.equal(list.status, 200);
  assert.ok(list.body.some(note => note.id === noteId));

  const second = await request("/notes", "POST", bob.token, noteInput({
    title: "Bob's note " + suffix, tags: [tagNames[0]],
  }));
  assert.equal(second.status, 201);
  bobNoteId = second.body.id;
  assert.equal(second.body.tags[0].id, sharedTagId);
  const tags = await request("/tags", "GET", alice.token);
  assert.equal(tags.status, 200);
  assert.ok(tags.body.some(tag => tag.id === sharedTagId && tag.name === tagNames[0]));
  const links = await database.query("SELECT note_id FROM note_tags WHERE tag_id = $1", [sharedTagId]);
  assert.ok(links.rows.some(row => row.note_id === noteId));
  assert.ok(links.rows.some(row => row.note_id === bobNoteId));
});

test("only the owner can change a note and ids are checked", async () => {
  const original = await request("/notes/" + noteId, "GET", alice.token);
  assert.equal((await request("/notes/" + noteId, "PUT", bob.token, noteInput())).status, 403);
  assert.equal((await request("/notes/" + noteId, "DELETE", bob.token)).status, 403);
  assert.deepEqual((await request("/notes/" + noteId, "GET", alice.token)).body, original.body);
  for (const id of ["invalid", "0", "-1", "2147483648", "1.5"]) {
    assert.equal((await request("/notes/" + id, "GET", alice.token)).status, 400);
  }
  assert.equal((await request("/notes/2147483647", "GET", alice.token)).status, 404);
  assert.equal((await request("/notes/2147483647", "PUT", alice.token, noteInput())).status, 404);
  assert.equal((await request("/notes/2147483647", "DELETE", alice.token)).status, 404);
});

test("reminders, tag changes and persistence across an API restart", async () => {
  const reminder = await request("/notes/" + noteId, "PUT", alice.token, noteInput({
    title: "Presentation reminder " + suffix,
    kind: "REMINDER",
    dueAt: "2027-01-06T15:00:00+01:00",
    tags: [tagNames[1]],
  }));
  assert.equal(reminder.status, 200);
  assert.equal(reminder.body.kind, "REMINDER");
  assert.equal(reminder.body.dueAt, "2027-01-06T14:00:00.000Z");
  assert.deepEqual(reminder.body.tags.map(tag => tag.name), [tagNames[1]]);
  const bobNote = await request("/notes/" + bobNoteId, "GET", bob.token);
  assert.equal(bobNote.body.tags[0].id, sharedTagId);
  const note = await request("/notes/" + noteId, "PUT", alice.token, noteInput({
    title: "Saved after restart " + suffix, dueAt: "2027-01-06T14:00:00Z", tags: [tagNames[1]],
  }));
  assert.equal(note.status, 200);
  assert.equal(note.body.dueAt, null);
  await stopServer();
  await startServer();
  const persisted = await request("/notes/" + noteId, "GET", bob.token);
  assert.equal(persisted.status, 200);
  assert.deepEqual(persisted.body, note.body);
});

test("owner deletion removes join rows while other notes and tags remain", async () => {
  const removed = await request("/notes/" + noteId, "DELETE", alice.token);
  assert.equal(removed.status, 204);
  assert.equal(removed.body, null);
  assert.equal((await request("/notes/" + noteId, "GET", bob.token)).status, 404);
  const links = await database.query("SELECT count(*)::int AS total FROM note_tags WHERE note_id = $1", [noteId]);
  assert.equal(links.rows[0].total, 0);
  assert.equal((await request("/notes/" + bobNoteId, "GET", alice.token)).status, 200);
  const tag = await database.query("SELECT id FROM tags WHERE id = $1", [sharedTagId]);
  assert.equal(tag.rows.length, 1);
});

test("unparseable ISO reminder dates return 400 without changing data", async () => {
  const counts = "SELECT (SELECT count(*) FROM notes) AS notes, (SELECT count(*) FROM tags) AS tags, (SELECT count(*) FROM note_tags) AS links";
  const before = await database.query(counts);
  const original = await request("/notes/" + bobNoteId, "GET", bob.token);
  const results = [];
  for (const dueAt of ["2027-006T14:00:00Z", "2027-01-06T14Z"]) {
    const input = noteInput({ kind: "REMINDER", dueAt, tags: [tagNames[0]] });
    const created = await request("/notes", "POST", alice.token, input);
    const edited = await request("/notes/" + bobNoteId, "PUT", bob.token, input);
    results.push({ dueAt, create: created.status, edit: edited.status });
  }
  assert.deepEqual(results, [
    { dueAt: "2027-006T14:00:00Z", create: 400, edit: 400 },
    { dueAt: "2027-01-06T14Z", create: 400, edit: 400 },
  ]);
  assert.deepEqual((await request("/notes/" + bobNoteId, "GET", bob.token)).body, original.body);
  assert.deepEqual((await database.query(counts)).rows, before.rows);
});
