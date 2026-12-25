import React, { useMemo } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ShopCard, { SkeletonCard } from "../components/ShopCard";
import StateBox from "../components/StateBox";
import { ShopSummary } from "./ShopDetailsScreen";
import { colors, radius, shadow } from "../theme";

export type FilterKey = "All" | "Pro" | "Saved";

const FILTERS: { key: FilterKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "All", label: "All centers", icon: "apps-outline" },
  { key: "Pro", label: "Pro partners", icon: "sparkles-outline" },
  { key: "Saved", label: "Saved", icon: "heart-outline" },
];

export default function ShopsTab({
  shops,
  loading,
  refreshing,
  error,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  favorites,
  onToggleFavorite,
  onRefresh,
  onOpenShop,
}: {
  shops: ShopSummary[];
  loading: boolean;
  refreshing: boolean;
  error: string;
  search: string;
  onSearchChange: (v: string) => void;
  filter: FilterKey;
  onFilterChange: (f: FilterKey) => void;
  favorites: Record<string, boolean>;
  onToggleFavorite: (id: string) => void;
  onRefresh: () => void;
  onOpenShop: (shop: ShopSummary) => void;
}) {
  const filteredShops = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = shops.filter((s) => {
      if (filter === "Pro" && !s.IsPremium) return false;
      if (filter === "Saved" && !favorites[s._id]) return false;
      if (!q) return true;
      return (
        s.ShopName?.toLowerCase().includes(q) ||
        s.City?.toLowerCase().includes(q) ||
        s.ExactLocation?.toLowerCase().includes(q)
      );
    });
    // Pro partners first
    return [...list].sort((a, b) => Number(!!b.IsPremium) - Number(!!a.IsPremium));
  }, [shops, search, filter, favorites]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      stickyHeaderIndices={[0]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* Sticky search */}
      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={onSearchChange}
            placeholder="Search by center name, city or area"
            placeholderTextColor={colors.subtle}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity
              onPress={() => onSearchChange("")}
              hitSlop={10}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={colors.subtle} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              activeOpacity={0.85}
              onPress={() => onFilterChange(f.key)}
              style={[styles.filterPill, active && styles.filterPillActive]}
            >
              <Ionicons name={f.icon} size={14} color={active ? "#fff" : colors.text} />
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* List header */}
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>Wash centers near you</Text>
        {!loading && !error && (
          <Text style={styles.listCount}>
            {filteredShops.length} {filteredShops.length === 1 ? "result" : "results"}
          </Text>
        )}
      </View>

      {/* List */}
      <View style={styles.list}>
        {error ? (
          <StateBox
            icon="cloud-offline-outline"
            tone="danger"
            title="Connection problem"
            message={error}
            actionLabel="Try again"
            onAction={onRefresh}
          />
        ) : loading ? (
          [0, 1, 2].map((i) => <SkeletonCard key={i} />)
        ) : filteredShops.length === 0 ? (
          <StateBox
            icon={filter === "Saved" ? "heart-outline" : "search-outline"}
            title={
              filter === "Saved"
                ? "No saved centers yet"
                : search
                ? "No matches found"
                : "No wash centers available"
            }
            message={
              filter === "Saved"
                ? "Tap the heart on any center to save it here."
                : search
                ? "Try a different name, city or area."
                : "Pull down to refresh and check again."
            }
            actionLabel={search || filter !== "All" ? "Clear filters" : undefined}
            onAction={() => {
              onSearchChange("");
              onFilterChange("All");
            }}
          />
        ) : (
          filteredShops.map((shop) => (
            <ShopCard
              key={shop._id}
              shop={shop}
              isFav={!!favorites[shop._id]}
              onToggleFav={() => onToggleFavorite(shop._id)}
              onPress={() => onOpenShop(shop)}
            />
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { paddingBottom: 32 },

  searchWrap: {
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 14,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    ...shadow(1),
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 48,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink },

  filterRow: { gap: 8, paddingHorizontal: 20, paddingTop: 16 },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  filterText: { fontSize: 13, fontWeight: "600", color: colors.text },
  filterTextActive: { color: "#fff", fontWeight: "700" },

  listHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  listTitle: { fontSize: 18, fontWeight: "800", color: colors.ink, letterSpacing: -0.2 },
  listCount: { fontSize: 13, fontWeight: "600", color: colors.muted },
  list: { paddingHorizontal: 20, gap: 16 },
});
