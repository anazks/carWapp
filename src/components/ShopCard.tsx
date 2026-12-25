import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ShopSummary } from "../screens/ShopDetailsScreen";
import { colors, radius, shadow } from "../theme";

export default function ShopCard({
  shop,
  isFav,
  onToggleFav,
  onPress,
}: {
  shop: ShopSummary;
  isFav: boolean;
  onToggleFav: () => void;
  onPress: () => void;
}) {
  const imageUrl = shop.media?.[0]?.url || shop.ProfileImage;
  const location = [shop.ExactLocation, shop.City].filter(Boolean).join(", ");

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${shop.ShopName}, ${location}`}
      style={styles.card}
    >
      <View style={styles.cover}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.coverImage} resizeMode="cover" />
        ) : (
          <View style={styles.coverPlaceholder}>
            <Ionicons name="car-sport" size={40} color={colors.primaryTint} />
          </View>
        )}

        {shop.IsPremium && (
          <View style={styles.proTag}>
            <Ionicons name="sparkles" size={11} color={colors.gold} />
            <Text style={styles.proTagText}>PRO PARTNER</Text>
          </View>
        )}

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onToggleFav}
          hitSlop={8}
          accessibilityLabel={isFav ? "Remove from saved" : "Save center"}
          style={styles.heartBtn}
        >
          <Ionicons
            name={isFav ? "heart" : "heart-outline"}
            size={18}
            color={isFav ? "#ef4444" : colors.ink}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.cardBody}>
        <View style={{ flex: 1 }}>
          <Text style={styles.shopName} numberOfLines={1}>
            {shop.ShopName}
          </Text>
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={13} color={colors.muted} />
            <Text style={styles.metaText} numberOfLines={1}>
              {location || "Location not listed"}
            </Text>
          </View>
          <View style={styles.tagRow}>
            <View style={styles.verifiedTag}>
              <Ionicons name="checkmark-circle" size={12} color={colors.success} />
              <Text style={styles.verifiedText}>Verified</Text>
            </View>
            {shop.Timing ? (
              <View style={styles.neutralTag}>
                <Ionicons name="time-outline" size={12} color={colors.muted} />
                <Text style={styles.neutralTagText}>{shop.Timing}</Text>
              </View>
            ) : null}
          </View>
        </View>
        <View style={styles.cta}>
          <Text style={styles.ctaText}>Book</Text>
          <Ionicons name="chevron-forward" size={14} color="#fff" />
        </View>
      </View>
    </TouchableOpacity>
  );
}

export function SkeletonCard() {
  return (
    <View style={[styles.card, { opacity: 0.7 }]}>
      <View style={[styles.cover, { backgroundColor: colors.divider }]} />
      <View style={[styles.cardBody, { flexDirection: "column", alignItems: "stretch", gap: 8 }]}>
        <View style={[styles.skelLine, { width: "60%", height: 14 }]} />
        <View style={[styles.skelLine, { width: "85%" }]} />
        <View style={[styles.skelLine, { width: "35%" }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow(1),
  },
  cover: { height: 160, backgroundColor: colors.divider },
  coverImage: { width: "100%", height: "100%" },
  coverPlaceholder: {
    flex: 1,
    backgroundColor: "#134e4a",
    alignItems: "center",
    justifyContent: "center",
  },
  proTag: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.goldSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  proTagText: { fontSize: 10, fontWeight: "800", color: colors.gold, letterSpacing: 0.5 },
  heartBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
    ...shadow(1),
  },
  cardBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  shopName: { fontSize: 16, fontWeight: "800", color: colors.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  metaText: { flex: 1, fontSize: 13, color: colors.muted },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  verifiedTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  verifiedText: { fontSize: 11, fontWeight: "700", color: colors.success },
  neutralTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.divider,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  neutralTagText: { fontSize: 11, fontWeight: "600", color: colors.text },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: colors.primary,
    paddingLeft: 14,
    paddingRight: 10,
    height: 38,
    borderRadius: radius.md,
  },
  ctaText: { fontSize: 13, fontWeight: "800", color: "#fff" },
  skelLine: { height: 10, borderRadius: 6, backgroundColor: colors.divider },
});
