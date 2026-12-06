import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { supabase } from "../lib/supabase";
import { colors } from "../theme";

export function AuthScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(mode: "signIn" | "signUp") {
    setBusy(true);
    setMessage(null);
    const credentials = { email: email.trim(), password };
    const { error } =
      mode === "signIn"
        ? await supabase.auth.signInWithPassword(credentials)
        : await supabase.auth.signUp(credentials);
    setBusy(false);
    if (error) setMessage(error.message);
    else if (mode === "signUp") setMessage("Account created. Check your email if confirmation is enabled.");
  }

  const canSubmit = email.includes("@") && password.length >= 6 && !busy;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Offline Notes</Text>
      <Text style={styles.subtitle}>Sign in once. After that, everything works without a connection.</Text>
      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password (6+ characters)"
        secureTextEntry
        autoComplete="password"
        value={password}
        onChangeText={setPassword}
      />
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Pressable
        style={[styles.button, !canSubmit && styles.disabled]}
        disabled={!canSubmit}
        onPress={() => void submit("signIn")}
      >
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign in</Text>}
      </Pressable>
      <Pressable disabled={!canSubmit} onPress={() => void submit("signUp")}>
        <Text style={[styles.link, !canSubmit && styles.disabled]}>Create an account</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, gap: 12, backgroundColor: colors.background },
  title: { fontSize: 28, fontWeight: "700", color: colors.text },
  subtitle: { fontSize: 15, color: colors.muted, marginBottom: 12 },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  message: { color: colors.muted, fontSize: 14 },
  button: { backgroundColor: colors.accent, borderRadius: 10, paddingVertical: 14, alignItems: "center" },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  link: { color: colors.accent, textAlign: "center", fontSize: 15, paddingVertical: 8 },
  disabled: { opacity: 0.5 },
});
