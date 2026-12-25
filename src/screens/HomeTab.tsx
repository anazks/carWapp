import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import StateBox from "../components/StateBox";
import { BookingCard } from "./BookingsTab";
import { ShopSummary, VehicleType } from "./ShopDetailsScreen";
import { MyBooking } from "../api/booking";
import { AuthUser } from "../api/auth";
import { findNearbyShops, searchShopsByPlace } from "../api/shop";
import { Coords, getCurrentLocation } from "../config/location";
import { useResponsive } from "../hooks/useResponsive";
import { colors, radius, shadow, SLOT_FEE } from "../theme";

export const VEHICLE_OPTIONS: {
  key: VehicleType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "Car", label: "Car", icon: "car-sport-outline" },
  { key: "Bike", label: "Bike", icon: "bicycle-outline" },
  { key: "Heavy Vehicle", label: "Heavy", icon: "bus-outline" },
];

const RADII = [5, 10, 20, 50, 100] as const;
const DEFAULT_RADIUS = 20;

type Mode = { kind: "near" } | { kind: "search"; query: string };
type LocState =
  | { status: "idle" | "locating" }
  | { status: "ready"; coords: Coords; city?: string }
  | { status: "failed"; message: string };

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function formatDistance(m?: number) {
  if (typeof m !== "number" || !isFinite(m)) return "";
  return m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}

export default function HomeTab({
  user,
  shops,
  vehicle,
  onVehicleChange,
  favorites,
  onToggleFavorite,
  nextBooking,
  upcomingCount,
  onRefresh,
  onOpenShop,
  onSeeAllShops,
  onSeeBookings,
}: {
  user: AuthUser | null;
  shops: ShopSummary[];
  loading?: boolean;
  refreshing?: boolean;
  error?: string;
  vehicle: VehicleType;
  onVehicleChange: (v: VehicleType) => void;
  favorites: Record<string, boolean>;
  onToggleFavorite: (id: string) => void;
  nextBooking: MyBooking | null;
  upcomingCount: number;
  onRefresh: () => void;
  onOpenShop: (shop: ShopSummary) => void;
  onSearchPress?: () => void;
  onSeeAllShops: () => void;
  onSeeBookings: () => void;
}) {
  const r = useResponsive();
  const styles = useMemo(() => makeStyles(r), [r]);

  const [loc, setLoc] = useState<LocState>({ status: "idle" });
  const [mode, setMode] = useState<Mode>({ kind: "near" });
  const [searchText, setSearchText] = useState("");
  const [radiusKm, setRadiusKm] = useState<number>(DEFAULT_RADIUS);
  const [results, setResults] = useState<ShopSummary[]>([]);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsError, setResultsError] = useState("");
  const [expandedFrom, setExpandedFrom] = useState<number | null>(null); // auto-widened from this radius
  const [placeName, setPlaceName] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const requestId = useRef(0);
  const modeRef = useRef<Mode>(mode);
  modeRef.current = mode;

  const coords = loc.status === "ready" ? loc.coords : null;

  // Cities that have centers, for one-tap search.
  const cities = useMemo(() => {
    const seen = new Map<string, string>();
    for (const s of shops) {
      const c = (s.City || "").trim();
      if (c && !seen.has(c.toLowerCase())) seen.set(c.toLowerCase(), c.charAt(0).toUpperCase() + c.slice(1));
    }
    return [...seen.values()].slice(0, 8);
  }, [shops]);

  // Nearby: if nothing is within the chosen radius, widen up to 100 km.
  const loadNearby = useCallback(async (c: Coords, startKm: number, autoWiden: boolean) => {
    const id = ++requestId.current;
    setResultsLoading(true);
    setResultsError("");
    setExpandedFrom(null);
    setPlaceName(null);
    try {
      const steps = autoWiden ? RADII.filter((k) => k >= startKm) : [startKm];
      for (const km of steps) {
        const res = await findNearbyShops<ShopSummary>(c.lat, c.lng, km);
        if (id !== requestId.current) return;
        if (res.shops.length > 0 || km === steps[steps.length - 1]) {
          setResults(res.shops);
          setRadiusKm(km);
          if (km !== startKm) setExpandedFrom(startKm);
          return;
        }
      }
    } catch {
      if (id === requestId.current) setResultsError("We couldn't load centers. Check your connection and try again.");
    } finally {
      if (id === requestId.current) setResultsLoading(false);
    }
  }, []);

  const loadSearch = useCallback(
    async (query: string, km: number) => {
      const id = ++requestId.current;
      setResultsLoading(true);
      setResultsError("");
      setExpandedFrom(null);
      try {
        const res = await searchShopsByPlace<ShopSummary>(query, km, coords);
        if (id !== requestId.current) return;
        setResults(res.shops);
        setPlaceName(res.place?.name ? res.place.name.split(",").slice(0, 2).join(",") : null);
      } catch {
        if (id === requestId.current) setResultsError("Search failed. Check your connection and try again.");
      } finally {
        if (id === requestId.current) setResultsLoading(false);
      }
    },
    [coords]
  );

  const locate = useCallback(async () => {
    setLoc({ status: "locating" });
    const res = await getCurrentLocation();
    if (res.ok) {
      setLoc({ status: "ready", coords: res.coords, city: res.city });
      // Don't replace search results the user is looking at.
      if (modeRef.current.kind === "near") loadNearby(res.coords, DEFAULT_RADIUS, true);
    } else {
      setLoc({ status: "failed", message: res.message });
    }
  }, [loadNearby]);

  useEffect(() => {
    locate();
  }, [locate]);

  const runSearch = (q: string) => {
    const query = q.trim();
    if (!query) return;
    setSearchText(query);
    setMode({ kind: "search", query });
    loadSearch(query, radiusKm);
  };

  const backToNearby = () => {
    setSearchText("");
    setMode({ kind: "near" });
    setPlaceName(null);
    if (coords) loadNearby(coords, DEFAULT_RADIUS, true);
    else {
      setResults([]);
      locate();
    }
  };

  const changeRadius = (km: number) => {
    setRadiusKm(km);
    if (mode.kind === "search") loadSearch(mode.query, km);
    else if (coords) loadNearby(coords, km, false);
  };

  const refreshAll = async () => {
    setPulling(true);
    onRefresh();
    if (mode.kind === "search") await loadSearch(mode.query, radiusKm);
    else if (coords) await loadNearby(coords, radiusKm, false);
    else await locate();
    setPulling(false);
  };

  const nextRadius = RADII.find((k) => k > radiusKm);
  const showingNear = mode.kind === "near";
  const needsLocation = showingNear && loc.status === "failed";
  const busy = resultsLoading || (showingNear && (loc.status === "locating" || loc.status === "idle"));

  const sectionTitle = showingNear ? "Wash centers near you" : `Results for “${mode.query}”`;
  const sectionSub = busy
    ? showingNear && loc.status !== "ready"
      ? "Finding your location…"
      : "Searching…"
    : showingNear
    ? expandedFrom
      ? `Nothing within ${expandedFrom} km, so showing up to ${radiusKm} km`
      : `Within ${radiusKm} km of you · ${results.length} ${results.length === 1 ? "center" : "centers"}`
    : `${results.length} ${results.length === 1 ? "center" : "centers"}${placeName ? ` in and around ${placeName}` : ""} · ${radiusKm} km radius`;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={pulling} onRefresh={refreshAll} tintColor={colors.primary} colors={[colors.primary]} />
      }
    >
      {/* ===== Hero ===== */}
      <View style={styles.hero}>
        <View style={styles.inner}>
          <View style={styles.heroTop}>
            <Text style={styles.greeting} numberOfLines={1}>
              {greeting()}
              {user?.firstName ? `, ${user.firstName}` : ""}
            </Text>
            <TouchableOpacity
              onPress={locate}
              activeOpacity={0.8}
              style={styles.locPill}
              accessibilityRole="button"
              accessibilityLabel="Refresh my location"
            >
              {loc.status === "locating" ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name={loc.status === "ready" ? "location" : "location-outline"} size={r.sz(14)} color={colors.primary} />
              )}
              <Text style={styles.locText} numberOfLines={1}>
                {loc.status === "ready"
                  ? loc.city || "Current location"
                  : loc.status === "locating"
                  ? "Locating…"
                  : "Set location"}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.headline}>Find a wash center and book in a minute</Text>

          <View style={styles.searchBox}>
            <Ionicons name="search" size={r.sz(18)} color={colors.muted} />
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              onSubmitEditing={() => runSearch(searchText)}
              placeholder="Search city, area or center"
              placeholderTextColor={colors.subtle}
              style={styles.searchInput}
              returnKeyType="search"
              autoCorrect={false}
            />
            {searchText.length > 0 ? (
              <TouchableOpacity onPress={backToNearby} hitSlop={10} accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={r.sz(18)} color={colors.subtle} />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={() => runSearch(searchText)}
              disabled={!searchText.trim()}
              style={[styles.searchBtn, !searchText.trim() && { opacity: 0.45 }]}
              accessibilityLabel="Search"
            >
              <Ionicons name="arrow-forward" size={r.sz(16)} color="#fff" />
            </TouchableOpacity>
          </View>

          {cities.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cityRow}>
              {coords && (
                <Chip
                  styles={styles}
                  icon="navigate"
                  label="Near me"
                  active={showingNear}
                  onPress={backToNearby}
                />
              )}
              {cities.map((c) => (
                <Chip
                  key={c}
                  styles={styles}
                  icon="business-outline"
                  label={c}
                  active={mode.kind === "search" && mode.query.toLowerCase() === c.toLowerCase()}
                  onPress={() => runSearch(c)}
                />
              ))}
            </ScrollView>
          )}
        </View>
      </View>

      <View style={styles.inner}>
        {/* ===== Next booking ===== */}
        {nextBooking && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Your next wash</Text>
              <TouchableOpacity onPress={onSeeBookings} hitSlop={8}>
                <Text style={styles.link}>{upcomingCount > 1 ? `All ${upcomingCount} upcoming` : "View bookings"}</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity activeOpacity={0.9} onPress={onSeeBookings}>
              <BookingCard booking={nextBooking} compact />
            </TouchableOpacity>
          </View>
        )}

        {/* ===== Results ===== */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle} numberOfLines={1}>
                {sectionTitle}
              </Text>
              <Text style={[styles.sectionSub, expandedFrom && !busy ? { color: colors.warning } : null]} numberOfLines={2}>
                {sectionSub}
              </Text>
            </View>
            {mode.kind === "search" && (
              <TouchableOpacity onPress={backToNearby} hitSlop={8}>
                <Text style={styles.link}>Near me</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Radius */}
          {!needsLocation && (
            <View style={styles.radiusRow} accessibilityRole="radiogroup" accessibilityLabel="Search radius">
              <Text style={styles.radiusLabel}>Radius</Text>
              {RADII.map((km) => {
                const active = radiusKm === km;
                return (
                  <TouchableOpacity
                    key={km}
                    onPress={() => changeRadius(km)}
                    activeOpacity={0.85}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    style={[styles.radiusChip, active && styles.radiusChipActive]}
                  >
                    <Text style={[styles.radiusText, active && styles.radiusTextActive]}>{km} km</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {needsLocation ? (
            <View style={styles.notice}>
              <View style={styles.noticeIcon}>
                <Ionicons name="location-outline" size={r.sz(22)} color={colors.primary} />
              </View>
              <Text style={styles.noticeTitle}>See centers near you</Text>
              <Text style={styles.noticeText}>{(loc as { message: string }).message}</Text>
              <View style={styles.noticeActions}>
                <TouchableOpacity style={styles.primaryBtn} onPress={locate} activeOpacity={0.9}>
                  <Ionicons name="locate" size={r.sz(16)} color="#fff" />
                  <Text style={styles.primaryBtnText}>Use my location</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.ghostBtn} onPress={onSeeAllShops} activeOpacity={0.9}>
                  <Text style={styles.ghostBtnText}>Browse all</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.noticeHint}>Or search by city or area above.</Text>
            </View>
          ) : resultsError ? (
            <StateBox
              icon="cloud-offline-outline"
              tone="danger"
              title="Connection problem"
              message={resultsError}
              actionLabel="Try again"
              onAction={refreshAll}
            />
          ) : busy ? (
            <View style={styles.grid}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.row, styles.gridItem, { opacity: 0.6 }]}>
                  <View style={[styles.thumb, { backgroundColor: colors.divider }]} />
                  <View style={{ flex: 1, gap: 8 }}>
                    <View style={[styles.skel, { width: "65%", height: 14 }]} />
                    <View style={[styles.skel, { width: "85%" }]} />
                    <View style={[styles.skel, { width: "40%" }]} />
                  </View>
                </View>
              ))}
            </View>
          ) : results.length === 0 ? (
            <View style={styles.notice}>
              <View style={styles.noticeIcon}>
                <Ionicons name="search-outline" size={r.sz(22)} color={colors.primary} />
              </View>
              <Text style={styles.noticeTitle}>
                {showingNear ? `No centers within ${radiusKm} km` : `No centers found for “${mode.query}”`}
              </Text>
              <Text style={styles.noticeText}>
                {nextRadius
                  ? `Try a wider radius, or search another city or area.`
                  : "We're adding new centers every week. Try another city, or browse every center."}
              </Text>
              <View style={styles.noticeActions}>
                {nextRadius ? (
                  <TouchableOpacity style={styles.primaryBtn} onPress={() => changeRadius(nextRadius)} activeOpacity={0.9}>
                    <Ionicons name="expand-outline" size={r.sz(16)} color="#fff" />
                    <Text style={styles.primaryBtnText}>Search {nextRadius} km</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity style={styles.ghostBtn} onPress={onSeeAllShops} activeOpacity={0.9}>
                  <Text style={styles.ghostBtnText}>Browse all centers</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.grid}>
              {results.map((shop) => (
                <ShopRow
                  key={shop._id}
                  shop={shop}
                  styles={styles}
                  iconSize={r.sz(18)}
                  isFav={!!favorites[shop._id]}
                  onToggleFav={() => onToggleFavorite(shop._id)}
                  onPress={() => onOpenShop(shop)}
                />
              ))}
            </View>
          )}

          {results.length > 0 && !busy && (
            <TouchableOpacity onPress={onSeeAllShops} style={styles.allBtn} activeOpacity={0.85}>
              <Text style={styles.allBtnText}>Browse all wash centers</Text>
              <Ionicons name="chevron-forward" size={r.sz(16)} color={colors.primaryDark} />
            </TouchableOpacity>
          )}
        </View>

        {/* ===== Vehicle ===== */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>What are you washing?</Text>
          <View style={[styles.vehicleRow, { marginTop: r.sz(10) }]}>
            {VEHICLE_OPTIONS.map((v) => {
              const active = vehicle === v.key;
              return (
                <TouchableOpacity
                  key={v.key}
                  activeOpacity={0.85}
                  onPress={() => onVehicleChange(v.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.vehicleCard, active && styles.vehicleCardActive]}
                >
                  <Ionicons name={v.icon} size={r.sz(22)} color={active ? colors.primary : colors.muted} />
                  <Text style={[styles.vehicleText, active && styles.vehicleTextActive]}>{v.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ===== Advance banner ===== */}
        <View style={styles.banner}>
          <View style={styles.bannerIcon}>
            <Ionicons name="shield-checkmark" size={r.sz(20)} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Reserve with a ₹{SLOT_FEE} advance</Text>
            <Text style={styles.bannerSub}>Lock your slot now and pay the balance at the center.</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

function Chip({
  styles,
  icon,
  label,
  active,
  onPress,
}: {
  styles: ReturnType<typeof makeStyles>;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={[styles.chip, active && styles.chipActive]}>
      <Ionicons name={icon} size={13} color={active ? "#fff" : colors.text} />
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function ShopRow({
  shop,
  styles,
  iconSize,
  isFav,
  onToggleFav,
  onPress,
}: {
  shop: ShopSummary;
  styles: ReturnType<typeof makeStyles>;
  iconSize: number;
  isFav: boolean;
  onToggleFav: () => void;
  onPress: () => void;
}) {
  const imageUrl = shop.media?.[0]?.url || shop.ProfileImage;
  const location = [shop.ExactLocation, shop.City].filter(Boolean).join(", ");
  const dist = formatDistance(shop.distance);
  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${shop.ShopName}${dist ? `, ${dist} away` : ""}`}
      style={[styles.row, styles.gridItem]}
    >
      <View style={styles.thumb}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <Ionicons name="car-sport" size={iconSize + 8} color={colors.primaryTint} />
        )}
        {shop.IsPremium ? (
          <View style={styles.proTag}>
            <Ionicons name="sparkles" size={9} color={colors.gold} />
            <Text style={styles.proTagText}>PRO</Text>
          </View>
        ) : null}
      </View>

      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={styles.rowTop}>
          <Text style={styles.shopName} numberOfLines={1}>
            {shop.ShopName}
          </Text>
          <TouchableOpacity onPress={onToggleFav} hitSlop={10} accessibilityLabel={isFav ? "Remove from saved" : "Save center"}>
            <Ionicons name={isFav ? "heart" : "heart-outline"} size={iconSize} color={isFav ? "#ef4444" : colors.subtle} />
          </TouchableOpacity>
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {location || "Location not listed"}
        </Text>
        <View style={styles.tagRow}>
          {dist ? (
            <View style={styles.distTag}>
              <Ionicons name="navigate" size={11} color={colors.primaryDark} />
              <Text style={styles.distText}>{dist}</Text>
            </View>
          ) : null}
          {shop.Timing ? (
            <View style={styles.neutralTag}>
              <Ionicons name="time-outline" size={11} color={colors.muted} />
              <Text style={styles.neutralText} numberOfLines={1}>
                {shop.Timing}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={iconSize - 2} color={colors.subtle} />
    </TouchableOpacity>
  );
}

function makeStyles(r: ReturnType<typeof useResponsive>) {
  const { fs, sz, gutter, contentWidth, isTablet } = r;
  return StyleSheet.create({
    scroll: { flex: 1, backgroundColor: colors.bg },
    content: { paddingBottom: sz(28) },
    inner: { width: contentWidth, alignSelf: "center", paddingHorizontal: gutter },

    hero: {
      backgroundColor: colors.surface,
      paddingTop: sz(4),
      paddingBottom: sz(16),
      borderBottomLeftRadius: sz(24),
      borderBottomRightRadius: sz(24),
      ...shadow(1),
    },
    heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
    greeting: { flex: 1, fontSize: fs(13), fontWeight: "600", color: colors.muted },
    locPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      maxWidth: "55%",
      paddingHorizontal: sz(10),
      height: sz(30),
      borderRadius: radius.pill,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
    },
    locText: { fontSize: fs(12), fontWeight: "700", color: colors.primaryDark, flexShrink: 1 },
    headline: {
      marginTop: sz(6),
      fontSize: fs(isTablet ? 26 : 22),
      lineHeight: fs(isTablet ? 32 : 28),
      fontWeight: "800",
      color: colors.ink,
      letterSpacing: -0.4,
    },
    searchBox: {
      marginTop: sz(14),
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingLeft: sz(14),
      paddingRight: 5,
      height: sz(50),
    },
    searchInput: { flex: 1, fontSize: fs(15), color: colors.ink, paddingVertical: 0 },
    searchBtn: {
      width: sz(38),
      height: sz(38),
      borderRadius: radius.sm + 2,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    cityRow: { gap: 8, paddingTop: sz(12) },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: sz(12),
      height: sz(32),
      borderRadius: radius.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
    chipText: { fontSize: fs(12.5), fontWeight: "600", color: colors.text, maxWidth: sz(140) },
    chipTextActive: { color: "#fff" },

    section: { paddingTop: sz(22) },
    sectionHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: sz(10) },
    sectionTitle: { fontSize: fs(17), fontWeight: "800", color: colors.ink, letterSpacing: -0.2 },
    sectionSub: { marginTop: 2, fontSize: fs(12.5), color: colors.muted, fontWeight: "500" },
    link: { fontSize: fs(13), fontWeight: "700", color: colors.primaryDark, marginTop: 2 },

    radiusRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: sz(12) },
    radiusLabel: { fontSize: fs(12), fontWeight: "700", color: colors.muted, marginRight: 2 },
    radiusChip: {
      paddingHorizontal: sz(11),
      height: sz(30),
      justifyContent: "center",
      borderRadius: radius.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    radiusChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    radiusText: { fontSize: fs(12), fontWeight: "700", color: colors.text },
    radiusTextActive: { color: "#fff" },

    grid: { flexDirection: isTablet ? "row" : "column", flexWrap: "wrap", gap: sz(10) },
    gridItem: isTablet ? { width: (contentWidth - gutter * 2 - sz(10)) / 2 } : {},
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: sz(12),
      padding: sz(10),
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      ...shadow(1),
    },
    thumb: {
      width: sz(78),
      height: sz(78),
      borderRadius: radius.md,
      overflow: "hidden",
      backgroundColor: "#134e4a",
      alignItems: "center",
      justifyContent: "center",
    },
    proTag: {
      position: "absolute",
      left: 4,
      top: 4,
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      backgroundColor: colors.goldSoft,
      paddingHorizontal: 5,
      paddingVertical: 2,
      borderRadius: 6,
    },
    proTagText: { fontSize: 9, fontWeight: "800", color: colors.gold, letterSpacing: 0.4 },
    rowTop: { flexDirection: "row", alignItems: "center", gap: 8 },
    shopName: { flex: 1, fontSize: fs(15), fontWeight: "800", color: colors.ink },
    meta: { marginTop: 3, fontSize: fs(12.5), color: colors.muted },
    tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: sz(8) },
    distTag: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 6,
    },
    distText: { fontSize: fs(11.5), fontWeight: "800", color: colors.primaryDark },
    neutralTag: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.divider,
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 6,
      maxWidth: "70%",
    },
    neutralText: { fontSize: fs(11.5), fontWeight: "600", color: colors.text },
    skel: { height: 10, borderRadius: 6, backgroundColor: colors.divider },

    notice: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: sz(24),
      paddingHorizontal: sz(20),
      alignItems: "center",
    },
    noticeIcon: {
      width: sz(52),
      height: sz(52),
      borderRadius: radius.pill,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: sz(10),
    },
    noticeTitle: { fontSize: fs(16), fontWeight: "800", color: colors.ink, textAlign: "center" },
    noticeText: { marginTop: 6, fontSize: fs(13), lineHeight: fs(19), color: colors.muted, textAlign: "center" },
    noticeActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: sz(16) },
    noticeHint: { marginTop: sz(12), fontSize: fs(12), color: colors.subtle },
    primaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.primary,
      paddingHorizontal: sz(16),
      height: sz(42),
      borderRadius: radius.md,
    },
    primaryBtnText: { fontSize: fs(14), fontWeight: "700", color: "#fff" },
    ghostBtn: {
      paddingHorizontal: sz(16),
      height: sz(42),
      justifyContent: "center",
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    ghostBtnText: { fontSize: fs(14), fontWeight: "700", color: colors.text },
    allBtn: {
      marginTop: sz(12),
      height: sz(44),
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      backgroundColor: colors.surface,
    },
    allBtnText: { fontSize: fs(14), fontWeight: "700", color: colors.primaryDark },

    vehicleRow: { flexDirection: "row", gap: 10 },
    vehicleCard: {
      flex: 1,
      alignItems: "center",
      gap: 6,
      paddingVertical: sz(13),
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
    },
    vehicleCardActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    vehicleText: { fontSize: fs(13), fontWeight: "600", color: colors.text },
    vehicleTextActive: { color: colors.primaryDark, fontWeight: "800" },

    banner: {
      marginTop: sz(18),
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: sz(14),
      borderRadius: radius.lg,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
    },
    bannerIcon: {
      width: sz(40),
      height: sz(40),
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    bannerTitle: { fontSize: fs(14), fontWeight: "800", color: colors.primaryDark },
    bannerSub: { fontSize: fs(12), color: colors.text, marginTop: 2, lineHeight: fs(17) },
  });
}
