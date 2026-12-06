import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";

import { SyncBadge } from "../components/SyncBadge";
import { clearLocalData, createNote, deleteNote, listNotes, type Note } from "../db/notes";
import { supabase } from "../lib/supabase";
import { useSync } from "../sync/useSync";
import { colors } from "../theme";

export function NotesScreen() {
  const db = useSQLiteContext();
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState("");

  const reload = useCallback(() => {
    void listNotes(db).then(setNotes);
  }, [db]);

  const { status, requestSync } = useSync(reload);

  useEffect(reload, [reload]);

  async function add() {
    const title = draft.trim();
    if (!title) return;
    setDraft("");
    await createNote(db, title);
    reload();
    requestSync();
  }

  async function remove(id: string) {
    await deleteNote(db, id);
    reload();
    requestSync();
  }

  async function signOut() {
    // Local data belongs to the signed-in user: wipe it so the next user starts clean.
    await clearLocalData(db);
    await supabase.auth.signOut();
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Notes</Text>
        <Pressable onPress={() => void signOut()} accessibilityRole="button">
          <Text style={styles.link}>Sign out</Text>
        </Pressable>
      </View>
      <SyncBadge status={status} />

      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          placeholder="Write a note…"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={() => void add()}
          returnKeyType="done"
        />
        <Pressable style={styles.button} onPress={() => void add()} accessibilityRole="button">
          <Text style={styles.buttonText}>Add</Text>
        </Pressable>
      </View>

      <FlatList
        data={notes}
        keyExtractor={(note) => note.id}
        contentContainerStyle={notes.length === 0 ? styles.emptyContainer : undefined}
        ListEmptyComponent={<Text style={styles.empty}>No notes yet. Try adding one in airplane mode.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardText}>
              <Text style={styles.noteTitle}>{item.title}</Text>
              <Text style={styles.meta}>
                {new Date(item.updatedAt).toLocaleString()}
                {item.dirty ? " · pending sync" : ""}
              </Text>
            </View>
            <Pressable onPress={() => void remove(item.id)} accessibilityLabel={`Delete ${item.title}`} hitSlop={12}>
              <Text style={styles.delete}>Delete</Text>
            </Pressable>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 64, paddingHorizontal: 20, gap: 12, backgroundColor: colors.background },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 28, fontWeight: "700", color: colors.text },
  link: { color: colors.accent, fontSize: 15 },
  composer: { flexDirection: "row", gap: 8, marginVertical: 8 },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  button: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 18, justifyContent: "center" },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  cardText: { flex: 1, gap: 4 },
  noteTitle: { fontSize: 16, color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
  delete: { color: colors.danger, fontSize: 14 },
  emptyContainer: { flexGrow: 1, justifyContent: "center" },
  empty: { textAlign: "center", color: colors.muted, fontSize: 15 },
});
