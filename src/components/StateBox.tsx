import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius } from "../theme";

export default function StateBox({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  tone = "neutral",
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: "neutral" | "danger";
}) {
  const danger = tone === "danger";
  return (
    <View style={styles.stateBox}>
      <View style={[styles.stateIcon, danger && { backgroundColor: colors.dangerSoft }]}>
        <Ionicons name={icon} size={26} color={danger ? colors.danger : colors.primary} />
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateMsg}>{message}</Text>
      {actionLabel && onAction && (
        <TouchableOpacity activeOpacity={0.85} onPress={onAction} style={styles.stateBtn}>
          <Text style={styles.stateBtnText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stateBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: "center",
  },
  stateIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  stateTitle: { fontSize: 16, fontWeight: "800", color: colors.ink, textAlign: "center" },
  stateMsg: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    textAlign: "center",
  },
  stateBtn: {
    marginTop: 16,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    height: 42,
    justifyContent: "center",
    borderRadius: radius.md,
  },
  stateBtnText: { fontSize: 14, fontWeight: "700", color: "#fff" },
});
