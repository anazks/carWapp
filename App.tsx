import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import Logo from "./src/components/Logo";
import { api } from "./src/config/api";
import ShopDetailsScreen, { ShopSummary, VehicleType } from "./src/screens/ShopDetailsScreen";
import AuthModal from "./src/components/AuthModal";
import { AuthUser } from "./src/api/auth";
import { colors, radius, shadow, SLOT_FEE } from "./src/theme";
import { googleSignOut } from "./src/config/google";

interface ShopItem extends ShopSummary {}

type FilterKey = "All" | "Pro" | "Saved";

const FILTERS: { key: FilterKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "All", label: "All centers", icon: "apps-outline" },
  { key: "Pro", label: "Pro partners", icon: "sparkles-outline" },
  { key: "Saved", label: "Saved", icon: "heart-outline" },
];

const VEHICLE_OPTIONS: { key: VehicleType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "Car", label: "Car", icon: "car-sport-outline" },
  { key: "Bike", label: "Bike", icon: "bicycle-outline" },
  { key: "Heavy Vehicle", label: "Heavy", icon: "bus-outline" },
];

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function App() {
  const [shops, setShops] = useState<ShopItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("All");
  const [vehicle, setVehicle] = useState<VehicleType>("Car");
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [selectedShop, setSelectedShop] = useState<ShopSummary | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalVisible, setAuthModalVisible] = useState(false);

  const fetchShops = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      let list: ShopItem[] = [];
      try {
        const res = await api.get("/shop/ViewAllShop");
        if (res.data?.success && Array.isArray(res.data.data)) {
          list = res.data.data;
        }
      } catch (viewErr: any) {
        if (viewErr?.response?.status !== 404) {
          throw viewErr;
        }
      }

      if (list.length === 0) {
        try {
          const nearRes = await api.get("/shop/findNearByShops", {
            params: { lng: 76.2673, lat: 9.9312, limit: 50 },
          });
          if (nearRes.data?.success && Array.isArray(nearRes.data.shops)) {
            list = nearRes.data.shops;
          }
        } catch {
          // Keep empty list if both endpoints return no shops
        }
      }

      setShops(list);
    } catch {
      setError("We couldn't load wash centers. Check your connection and try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchShops();
  }, [fetchShops]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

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

  const handleAccountPress = () => {
    if (!token) {
      setAuthModalVisible(true);
      return;
    }
    Alert.alert(
      authUser?.firstName ? `${authUser.firstName} ${authUser.lastName || ""}`.trim() : "Your account",
      authUser?.email || "",
      [
        { text: "Close", style: "cancel" },
        {
          text: "Sign out",
          style: "destructive",
          onPress: () => {
            setToken(null);
            setAuthUser(null);
            googleSignOut();
          },
        },
      ]
    );
  };

  const authModal = (
    <AuthModal
      visible={authModalVisible}
      onClose={() => setAuthModalVisible(false)}
      onSuccess={(newToken, newUser) => {
        setToken(newToken);
        setAuthUser(newUser);
      }}
    />
  );

  if (selectedShop) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <ShopDetailsScreen
          shop={selectedShop}
          token={token}
          user={authUser}
          initialVehicle={vehicle}
          isFavorite={!!favorites[selectedShop._id]}
          onToggleFavorite={() => toggleFavorite(selectedShop._id)}
          onRequireAuth={() => setAuthModalVisible(true)}
          onBack={() => setSelectedShop(null)}
        />
        {authModal}
      </SafeAreaProvider>
    );
  }

  const initials =
    (authUser?.firstName?.[0] || "") + (authUser?.lastName?.[0] || "") || "U";

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <StatusBar style="dark" />

        {/* Header */}
        <View style={styles.header}>
          <Logo />
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleAccountPress}
            accessibilityRole="button"
            accessibilityLabel={token ? "Account options" : "Sign in"}
            style={token ? styles.avatar : styles.signInBtn}
          >
            {token ? (
              <Text style={styles.avatarText}>{initials.toUpperCase()}</Text>
            ) : (
              <>
                <Ionicons name="person-outline" size={15} color={colors.primaryDark} />
                <Text style={styles.signInText}>Sign in</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          stickyHeaderIndices={[1]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchShops(true)}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          {/* Intro */}
          <View style={styles.intro}>
            <Text style={styles.greeting}>
              {greeting()}
              {authUser?.firstName ? `, ${authUser.firstName}` : ""}
            </Text>
            <Text style={styles.headline}>Book your next wash in under a minute</Text>
          </View>

          {/* Sticky search */}
          <View style={styles.searchWrap}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={18} color={colors.muted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search by center name, city or area"
                placeholderTextColor={colors.subtle}
                style={styles.searchInput}
                returnKeyType="search"
              />
              {search.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearch("")}
                  hitSlop={10}
                  accessibilityLabel="Clear search"
                >
                  <Ionicons name="close-circle" size={18} color={colors.subtle} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Vehicle picker */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>What are you washing?</Text>
            <View style={styles.vehicleRow}>
              {VEHICLE_OPTIONS.map((v) => {
                const active = vehicle === v.key;
                return (
                  <TouchableOpacity
                    key={v.key}
                    activeOpacity={0.85}
                    onPress={() => setVehicle(v.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.vehicleCard, active && styles.vehicleCardActive]}
                  >
                    <Ionicons
                      name={v.icon}
                      size={22}
                      color={active ? colors.primary : colors.muted}
                    />
                    <Text style={[styles.vehicleText, active && styles.vehicleTextActive]}>
                      {v.label}
                    </Text>
                    {active && (
                      <View style={styles.vehicleCheck}>
                        <Ionicons name="checkmark" size={10} color="#fff" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* How it works banner */}
          <View style={styles.banner}>
            <View style={styles.bannerIcon}>
              <Ionicons name="shield-checkmark" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>Reserve for just ₹{SLOT_FEE}</Text>
              <Text style={styles.bannerSub}>
                Lock your slot now and pay the rest at the center.
              </Text>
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
                  onPress={() => setFilter(f.key)}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                >
                  <Ionicons
                    name={f.icon}
                    size={14}
                    color={active ? "#fff" : colors.text}
                  />
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {f.label}
                  </Text>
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
                onAction={() => fetchShops()}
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
                  setSearch("");
                  setFilter("All");
                }}
              />
            ) : (
              filteredShops.map((shop) => (
                <ShopCard
                  key={shop._id}
                  shop={shop}
                  isFav={!!favorites[shop._id]}
                  onToggleFav={() => toggleFavorite(shop._id)}
                  onPress={() => setSelectedShop(shop)}
                />
              ))
            )}
          </View>
        </ScrollView>

        {authModal}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function ShopCard({
  shop,
  isFav,
  onToggleFav,
  onPress,
}: {
  shop: ShopItem;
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

function SkeletonCard() {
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

function StateBox({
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
  safe: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: colors.surface,
  },
  signInBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  signInText: { fontSize: 13, fontWeight: "700", color: colors.primaryDark },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontWeight: "800", fontSize: 14 },

  scroll: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { paddingBottom: 40 },

  intro: {
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 4,
  },
  greeting: { fontSize: 13, fontWeight: "600", color: colors.muted },
  headline: {
    marginTop: 4,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.4,
  },

  searchWrap: {
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingTop: 12,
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

  section: { paddingHorizontal: 20, paddingTop: 20 },
  sectionLabel: { fontSize: 14, fontWeight: "700", color: colors.ink, marginBottom: 10 },
  vehicleRow: { flexDirection: "row", gap: 10 },
  vehicleCard: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  vehicleCardActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  vehicleText: { fontSize: 13, fontWeight: "600", color: colors.text },
  vehicleTextActive: { color: colors.primaryDark, fontWeight: "800" },
  vehicleCheck: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 16,
    height: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  banner: {
    marginHorizontal: 20,
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  bannerIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  bannerTitle: { fontSize: 14, fontWeight: "800", color: colors.primaryDark },
  bannerSub: { fontSize: 12, color: colors.text, marginTop: 2, lineHeight: 17 },

  filterRow: { gap: 8, paddingHorizontal: 20, paddingTop: 20 },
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
    paddingTop: 22,
    paddingBottom: 12,
  },
  listTitle: { fontSize: 18, fontWeight: "800", color: colors.ink, letterSpacing: -0.2 },
  listCount: { fontSize: 13, fontWeight: "600", color: colors.muted },

  list: { paddingHorizontal: 20, gap: 16 },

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
  stateTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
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
