import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { useSQLiteContext } from "expo-sqlite";

import { sync } from "./engine";

export type SyncStatus =
  | { kind: "idle"; lastSyncedAt: Date | null }
  | { kind: "syncing" }
  | { kind: "offline" }
  | { kind: "error"; message: string };

/**
 * Runs a sync when the app starts, comes back to the foreground or regains a connection,
 * and exposes `requestSync` to call after local writes.
 */
export function useSync(onSynced: () => void): { status: SyncStatus; requestSync: () => void } {
  const db = useSQLiteContext();
  const [status, setStatus] = useState<SyncStatus>({ kind: "idle", lastSyncedAt: null });
  const online = useRef(true);
  const onSyncedRef = useRef(onSynced);
  useEffect(() => {
    onSyncedRef.current = onSynced;
  }, [onSynced]);

  const requestSync = useCallback(() => {
    if (!online.current) {
      setStatus({ kind: "offline" });
      return;
    }
    setStatus({ kind: "syncing" });
    sync(db)
      .then(({ pulled }) => {
        setStatus({ kind: "idle", lastSyncedAt: new Date() });
        if (pulled > 0) onSyncedRef.current();
      })
      .catch((error: unknown) => {
        setStatus({ kind: "error", message: error instanceof Error ? error.message : String(error) });
      });
  }, [db]);

  useEffect(() => {
    const unsubscribeNet = NetInfo.addEventListener((state) => {
      const isOnline = state.isConnected === true && state.isInternetReachable !== false;
      const cameBack = isOnline && !online.current;
      online.current = isOnline;
      if (!isOnline) setStatus({ kind: "offline" });
      if (cameBack) requestSync();
    });
    const appState = AppState.addEventListener("change", (next) => {
      if (next === "active") requestSync();
    });
    requestSync();
    return () => {
      unsubscribeNet();
      appState.remove();
    };
  }, [requestSync]);

  return { status, requestSync };
}
