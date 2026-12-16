import { useState } from "react";
import {
  Button,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ApiError, request } from "./api";

type Note = {
  id: number;
  title: string;
  content: string;
  kind: "NOTE" | "REMINDER";
  dueAt: string | null;
  createdAt: string;
  ownerId: number;
  owner: { id: number; name: string };
  tags: { id: number; name: string }[];
};

export default function App() {
  const [email, setEmail] = useState("bob@example.com");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const selected = notes.find((note) => note.id === selectedId);
  const tags = [...new Set(notes.flatMap((note) => note.tags.map((item) => item.name)))].sort();
  const query = search.trim().toLowerCase();
  const visibleNotes = notes.filter(
    (note) =>
      `${note.title} ${note.content}`.toLowerCase().includes(query) &&
      (!tag || note.tags.some((item) => item.name === tag)),
  );

  function logOut() {
    setToken("");
    setNotes([]);
    setSelectedId(null);
    setSearch("");
    setTag("");
    setPassword("");
    setMessage("");
  }

  function showError(error: unknown) {
    if (error instanceof ApiError && error.status === 401 && token) {
      logOut();
      setMessage("Your session expired. Please log in again.");
      return;
    }
    setMessage(error instanceof Error ? error.message : "The request failed.");
  }

  async function logIn() {
    setBusy(true);
    setMessage("");
    try {
      const login = await request<{ token: string }>("/auth/login", undefined, {
        email: email.trim(),
        password,
      });
      const list = await request<Note[]>("/notes", login.token);
      setToken(login.token);
      setNotes(list);
      setPassword("");
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    setBusy(true);
    setMessage("");
    try {
      const list = await request<Note[]>("/notes", token);
      setNotes(list);
      if (tag && !list.some((note) => note.tags.some((item) => item.name === tag))) setTag("");
      if (selectedId !== null && !list.some((note) => note.id === selectedId)) {
        setSelectedId(null);
        setMessage("That note is no longer available.");
      }
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Text style={styles.heading}>Note Board</Text>
      <Text style={styles.muted}>Notes and reminders, shared in one place.</Text>
      <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
      {!token ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
          <Text style={styles.title}>Log in</Text>
          <Text>Email</Text>
          <TextInput
            accessibilityLabel="Email"
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="username"
            editable={!busy}
          />
          <Text>Password</Text>
          <TextInput
            accessibilityLabel="Password"
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            editable={!busy}
            returnKeyType="go"
            onSubmitEditing={() => { if (!busy && email.trim() && password) void logIn(); }}
          />
          <Button title={busy ? "Logging in..." : "Log in"} disabled={busy || !email.trim() || !password} onPress={logIn} color="#23645e" />
          <Text style={styles.muted}>Create an account and write notes in the web app. Use the same account here.</Text>
        </ScrollView>
      ) : (
        <>
          <View style={styles.actions}>
            <Button title={busy ? "Refreshing..." : "Refresh"} disabled={busy} onPress={refresh} color="#23645e" />
            <Button title="Log out" disabled={busy} onPress={logOut} color="#23645e" />
          </View>
          {selected ? (
            <ScrollView contentContainerStyle={styles.details}>
              <Button title="Back to notes" onPress={() => setSelectedId(null)} color="#23645e" />
              <View style={styles.card}>
                <Text style={styles.kind}>{selected.kind === "REMINDER" ? "Reminder" : "Note"}</Text>
                <Text selectable style={styles.title}>{selected.title}</Text>
                <Text style={styles.muted}>By {selected.owner.name}</Text>
                {selected.dueAt && <Text style={styles.due}>Due {new Date(selected.dueAt).toLocaleString()}</Text>}
                {selected.tags.length > 0 && <Text style={styles.tags}>{selected.tags.map((item) => `#${item.name}`).join("  ")}</Text>}
                <Text selectable style={styles.content}>{selected.content}</Text>
              </View>
            </ScrollView>
          ) : (
            <FlatList
              data={visibleNotes}
              keyExtractor={(note) => String(note.id)}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.list}
              ListHeaderComponent={
                <View style={styles.filters}>
                  <Text>Search notes</Text>
                  <TextInput
                    accessibilityLabel="Search notes"
                    style={styles.input}
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Title or content"
                    autoCorrect={false}
                    returnKeyType="search"
                  />
                  <Text>Filter by tag</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagRow} keyboardShouldPersistTaps="handled">
                    {["", ...tags].map((name) => (
                      <Pressable
                        key={name}
                        onPress={() => setTag(name)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: tag === name }}
                        style={[styles.chip, tag === name && styles.activeChip]}
                      >
                        <Text style={tag === name ? styles.activeText : styles.chipText}>{name || "All tags"}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  <Text style={styles.muted}>{visibleNotes.length} {visibleNotes.length === 1 ? "note" : "notes"}</Text>
                </View>
              }
              ListEmptyComponent={
                <Text style={styles.muted}>
                  {notes.length ? "No notes match your search or tag." : "No notes yet. Create one in the web app."}
                </Text>
              }
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => setSelectedId(item.id)}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${item.title}`}
                  style={styles.card}
                >
                  <Text style={styles.kind}>{item.kind === "REMINDER" ? "Reminder" : "Note"}</Text>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.muted}>By {item.owner.name}</Text>
                  {item.dueAt && <Text style={styles.due}>Due {new Date(item.dueAt).toLocaleString()}</Text>}
                  <Text numberOfLines={2} style={styles.preview}>{item.content}</Text>
                  {item.tags.length > 0 && <Text style={styles.tags}>{item.tags.map((entry) => `#${entry.name}`).join("  ")}</Text>}
                  <Text style={styles.open}>Read note →</Text>
                </Pressable>
              )}
            />
          )}
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 60, paddingBottom: 24, backgroundColor: "#f4f6f5" },
  heading: { fontSize: 28, fontWeight: "bold", color: "#1c3734", marginBottom: 6 },
  title: { fontSize: 20, fontWeight: "bold", color: "#1c3734", marginBottom: 6 },
  muted: { color: "#54635f", lineHeight: 21 },
  message: { marginVertical: 12, color: "#8c3434", lineHeight: 21 },
  form: { gap: 10, paddingBottom: 30 },
  input: { borderWidth: 1, borderColor: "#9daaa6", borderRadius: 5, padding: 12, backgroundColor: "white", color: "#1c3734" },
  actions: { flexDirection: "row", justifyContent: "space-between", marginBottom: 14 },
  filters: { gap: 8, marginBottom: 16 },
  tagRow: { gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: "#9daaa6", borderRadius: 18, backgroundColor: "white" },
  activeChip: { backgroundColor: "#23645e", borderColor: "#23645e" },
  chipText: { color: "#23645e" },
  activeText: { color: "white" },
  list: { paddingBottom: 20 },
  details: { gap: 16, paddingBottom: 30 },
  card: { padding: 16, marginBottom: 12, backgroundColor: "white", borderWidth: 1, borderColor: "#d2dcd7", borderRadius: 7 },
  kind: { color: "#23645e", fontSize: 12, fontWeight: "bold", marginBottom: 7, textTransform: "uppercase" },
  due: { color: "#74501e", marginTop: 7, lineHeight: 21 },
  preview: { marginTop: 10, lineHeight: 22, color: "#263d37" },
  tags: { color: "#23645e", marginTop: 10, lineHeight: 21 },
  content: { marginTop: 18, lineHeight: 24, fontSize: 16, color: "#263d37" },
  open: { color: "#23645e", marginTop: 12, fontWeight: "bold" },
});
