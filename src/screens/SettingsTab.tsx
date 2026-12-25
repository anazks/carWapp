import React from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AuthUser } from "../api/auth";
import { API_BASE_URL } from "../config/api";
import { VehicleType } from "./ShopDetailsScreen";
import { VEHICLE_OPTIONS } from "./HomeTab";
import { colors, radius, shadow } from "../theme";

const APP_VERSION: string = require("../../app.json").expo.version;

export default function SettingsTab({
  user,
  signedIn,
  vehicle,
  onVehicleChange,
  savedCount,
  bookingCount,
  onSignIn,
  onSignOut,
  onOpenSaved,
  onOpenBookings,
}: {
  user: AuthUser | null;
  signedIn: boolean;
  vehicle: VehicleType;
  onVehicleChange: (v: VehicleType) => void;
  savedCount: number;
  bookingCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenSaved: () => void;
  onOpenBookings: () => void;
}) {
  const name = `${user?.firstName || ""} ${user?.lastName || ""}`.trim();
  const initials = ((user?.firstName?.[0] || "") + (user?.lastName?.[0] || "")).toUpperCase() || "U";

  const confirmSignOut = () =>
    Alert.alert("Sign out?", "You'll need to sign in again to book or see your bookings.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: onSignOut },
    ]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Settings</Text>

      {/* Profile */}
      {signedIn ? (
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {name || "Your account"}
            </Text>
            {user?.email ? (
              <Text style={styles.meta} numberOfLines={1}>
                {user.email}
              </Text>
            ) : null}
            {user?.mobileNo ? <Text style={styles.meta}>{user.mobileNo}</Text> : null}
          </View>
        </View>
      ) : (
        <TouchableOpacity activeOpacity={0.9} onPress={onSignIn} style={styles.profile}>
          <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="person-outline" size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>Sign in</Text>
            <Text style={styles.meta}>Book slots and keep track of your washes</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
        </TouchableOpacity>
      )}

      {/* Default vehicle */}
      <Text style={styles.groupLabel}>Default vehicle</Text>
      <View style={styles.group}>
        <View style={styles.vehicleRow}>
          {VEHICLE_OPTIONS.map((v) => {
            const active = vehicle === v.key;
            return (
              <TouchableOpacity
                key={v.key}
                activeOpacity={0.85}
                onPress={() => onVehicleChange(v.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.vehicleBtn, active && styles.vehicleBtnActive]}
              >
                <Ionicons name={v.icon} size={18} color={active ? colors.primary : colors.muted} />
                <Text style={[styles.vehicleText, active && styles.vehicleTextActive]}>
                  {v.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Activity */}
      <Text style={styles.groupLabel}>Activity</Text>
      <View style={styles.group}>
        <Row
          icon="calendar-outline"
          label="My bookings"
          value={signedIn ? String(bookingCount) : undefined}
          onPress={onOpenBookings}
        />
        <Row
          icon="heart-outline"
          label="Saved centers"
          value={String(savedCount)}
          onPress={onOpenSaved}
          last
        />
      </View>

      {/* About */}
      <Text style={styles.groupLabel}>About</Text>
      <View style={styles.group}>
        <Row icon="information-circle-outline" label="App version" value={APP_VERSION} />
        <Row
          icon="server-outline"
          label="Server"
          value={API_BASE_URL.replace(/^https?:\/\//, "")}
          last
        />
      </View>

      {signedIn && (
        <TouchableOpacity activeOpacity={0.85} onPress={confirmSignOut} style={styles.signOut}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

function Row({
  icon,
  label,
  value,
  onPress,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
}) {
  const body = (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <Text style={styles.rowLabel}>{label}</Text>
      {value ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {onPress && <Ionicons name="chevron-forward" size={16} color={colors.subtle} />}
    </View>
  );
  return onPress ? (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} accessibilityRole="button">
      {body}
    </TouchableOpacity>
  ) : (
    body
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 32 },
  title: { fontSize: 22, fontWeight: "800", color: colors.ink, letterSpacing: -0.4, marginBottom: 16 },

  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    ...shadow(1),
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontWeight: "800", fontSize: 18 },
  name: { fontSize: 17, fontWeight: "800", color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },

  groupLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 24,
    marginBottom: 8,
    marginLeft: 4,
  },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },

  vehicleRow: { flexDirection: "row", gap: 8, padding: 10 },
  vehicleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  vehicleBtnActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  vehicleText: { fontSize: 13, fontWeight: "600", color: colors.text },
  vehicleTextActive: { color: colors.primaryDark, fontWeight: "800" },

  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, height: 54 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.ink },
  rowValue: { maxWidth: "45%", fontSize: 13, color: colors.muted, fontWeight: "600" },

  signOut: {
    marginTop: 24,
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  signOutText: { fontSize: 15, fontWeight: "800", color: colors.danger },
});
