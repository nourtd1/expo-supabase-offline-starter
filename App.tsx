import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SQLiteProvider } from "expo-sqlite";
import type { Session } from "@supabase/supabase-js";

import { migrate } from "./src/db/migrations";
import { supabase } from "./src/lib/supabase";
import { AuthScreen } from "./src/screens/AuthScreen";
import { NotesScreen } from "./src/screens/NotesScreen";

export default function App() {
  // undefined = still reading the stored session (works offline).
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <SQLiteProvider databaseName="app.db" onInit={migrate}>
      <StatusBar style="dark" />
      {session === undefined ? (
        <View style={{ flex: 1, justifyContent: "center" }}>
          <ActivityIndicator />
        </View>
      ) : session ? (
        <NotesScreen key={session.user.id} />
      ) : (
        <AuthScreen />
      )}
    </SQLiteProvider>
  );
}
