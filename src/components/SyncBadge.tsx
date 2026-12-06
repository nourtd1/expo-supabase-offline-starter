import { StyleSheet, Text, View } from "react-native";

import type { SyncStatus } from "../sync/useSync";
import { colors } from "../theme";

function describe(status: SyncStatus): { label: string; color: string } {
  switch (status.kind) {
    case "syncing":
      return { label: "Syncing…", color: colors.accent };
    case "offline":
      return { label: "Offline · changes saved on device", color: colors.warning };
    case "error":
      return { label: "Sync failed · will retry", color: colors.danger };
    case "idle":
      return {
        label: status.lastSyncedAt ? `Synced ${status.lastSyncedAt.toLocaleTimeString()}` : "Ready",
        color: colors.success,
      };
  }
}

export function SyncBadge({ status }: { status: SyncStatus }) {
  const { label, color } = describe(status);
  return (
    <View style={styles.row} accessibilityRole="text" accessibilityLabel={label}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { color: colors.muted, fontSize: 13 },
});
