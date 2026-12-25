import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius } from "../theme";

export type TabKey = "home" | "shops" | "bookings" | "settings";

const TABS: {
  key: TabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "home", label: "Home", icon: "home-outline", activeIcon: "home" },
  { key: "shops", label: "Shops", icon: "storefront-outline", activeIcon: "storefront" },
  { key: "bookings", label: "Bookings", icon: "calendar-outline", activeIcon: "calendar" },
  { key: "settings", label: "Settings", icon: "settings-outline", activeIcon: "settings" },
];

export default function TabBar({
  active,
  onChange,
  badges = {},
}: {
  active: TabKey;
  onChange: (tab: TabKey) => void;
  badges?: Partial<Record<TabKey, number>>;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}
      accessibilityRole="tablist"
    >
      {TABS.map((t) => {
        const isActive = active === t.key;
        const badge = badges[t.key] || 0;
        return (
          <TouchableOpacity
            key={t.key}
            activeOpacity={0.8}
            onPress={() => onChange(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={badge ? `${t.label}, ${badge} upcoming` : t.label}
            style={styles.item}
          >
            <View style={[styles.iconWrap, isActive && styles.iconWrapActive]}>
              <Ionicons
                name={isActive ? t.activeIcon : t.icon}
                size={21}
                color={isActive ? colors.primary : colors.muted}
              />
              {badge > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]}>{t.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  item: { flex: 1, alignItems: "center", gap: 3 },
  iconWrap: {
    width: 52,
    height: 30,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: { backgroundColor: colors.primarySoft },
  label: { fontSize: 11, fontWeight: "600", color: colors.muted },
  labelActive: { color: colors.primaryDark, fontWeight: "800" },
  badge: {
    position: "absolute",
    top: -2,
    right: 6,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  badgeText: { fontSize: 9, fontWeight: "800", color: "#fff" },
});
