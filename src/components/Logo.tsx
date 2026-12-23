import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Stop, Rect, Path } from "react-native-svg";

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <LinearGradient id="bmw-mobile-logo" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#0d9488" />
          <Stop offset="1" stopColor="#14b8a6" />
        </LinearGradient>
      </Defs>
      <Rect width="64" height="64" rx="16" fill="url(#bmw-mobile-logo)" />
      <Path
        d="M32 13c0 0-13.5 15-13.5 24.5a13.5 13.5 0 0 0 27 0C45.5 28 32 13 32 13z"
        fill="#ffffff"
      />
      <Path
        d="M25.5 38.5a6.5 6.5 0 0 0 6.5 6.5"
        stroke="#0d9488"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M47 13l1.3 3.2L51.5 17.5l-3.2 1.3L47 22l-1.3-3.2L42.5 17.5l3.2-1.3z"
        fill="#ccfbf1"
      />
    </Svg>
  );
}

export default function Logo() {
  return (
    <View style={styles.row}>
      <LogoMark size={36} />
      <View>
        <Text style={styles.title}>BookMyWash</Text>
        <Text style={styles.subtitle}>Slots in seconds</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0f172a",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748b",
  },
});
