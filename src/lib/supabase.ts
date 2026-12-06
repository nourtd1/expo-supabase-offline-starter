import { AppState, Platform } from "react-native";
import { createClient, processLock } from "@supabase/supabase-js";
import Storage from "expo-sqlite/kv-store";

import type { Database } from "./database.types";
import { env } from "./env";

export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    // The session lives in SQLite too, so the user stays signed in offline.
    storage: Storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
});

// Only refresh the token while the app is in the foreground.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });
}
