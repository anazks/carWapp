import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import Logo from "./src/components/Logo";
import TabBar, { TabKey } from "./src/components/TabBar";
import AuthModal from "./src/components/AuthModal";
import { api } from "./src/config/api";
import ShopDetailsScreen, { ShopSummary, VehicleType } from "./src/screens/ShopDetailsScreen";
import HomeTab from "./src/screens/HomeTab";
import ShopsTab, { FilterKey } from "./src/screens/ShopsTab";
import BookingsTab from "./src/screens/BookingsTab";
import SettingsTab from "./src/screens/SettingsTab";
import { AuthUser } from "./src/api/auth";
import { MyBooking, bookingStart, getMyBookings, isUpcoming } from "./src/api/booking";
import { googleSignOut } from "./src/config/google";
import { colors, radius } from "./src/theme";

const BOOKINGS_PAGE = 20;

export default function App() {
  const [tab, setTab] = useState<TabKey>("home");

  // Shops
  const [shops, setShops] = useState<ShopSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("All");
  const [vehicle, setVehicle] = useState<VehicleType>("Car");
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [selectedShop, setSelectedShop] = useState<ShopSummary | null>(null);

  // Auth
  const [token, setToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalVisible, setAuthModalVisible] = useState(false);

  // Bookings
  const [bookings, setBookings] = useState<MyBooking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsRefreshing, setBookingsRefreshing] = useState(false);
  const [bookingsLoadingMore, setBookingsLoadingMore] = useState(false);
  const [bookingsCursor, setBookingsCursor] = useState<string | null>(null);
  const [bookingsHasMore, setBookingsHasMore] = useState(false);
  const [bookingsError, setBookingsError] = useState("");
  const bookingsLoaded = useRef(false);

  const fetchShops = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      let list: ShopSummary[] = [];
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

  // mode: "initial" shows a spinner, "refresh" uses pull-to-refresh, "silent" updates quietly.
  const fetchBookings = useCallback(
    async (mode: "initial" | "refresh" | "silent" = "initial") => {
      if (!token) return;
      if (mode === "initial") setBookingsLoading(true);
      if (mode === "refresh") setBookingsRefreshing(true);
      setBookingsError("");
      try {
        const res = await getMyBookings(token, { limit: BOOKINGS_PAGE });
        const list = Array.isArray(res?.bookings) ? res.bookings : [];
        setBookings(list);
        setBookingsCursor(res?.nextCursor || null);
        setBookingsHasMore(list.length >= BOOKINGS_PAGE && !!res?.nextCursor);
        bookingsLoaded.current = true;
      } catch (err: any) {
        setBookingsError(
          err?.response?.data?.message ||
            "We couldn't load your bookings. Check your connection and try again."
        );
      } finally {
        setBookingsLoading(false);
        setBookingsRefreshing(false);
      }
    },
    [token]
  );

  const loadMoreBookings = useCallback(async () => {
    if (!token || !bookingsCursor || bookingsLoadingMore) return;
    setBookingsLoadingMore(true);
    try {
      const res = await getMyBookings(token, { limit: BOOKINGS_PAGE, lastDate: bookingsCursor });
      const more = Array.isArray(res?.bookings) ? res.bookings : [];
      setBookings((prev) => {
        const seen = new Set(prev.map((b) => b._id));
        return [...prev, ...more.filter((b) => !seen.has(b._id))];
      });
      setBookingsCursor(res?.nextCursor || null);
      setBookingsHasMore(more.length >= BOOKINGS_PAGE && !!res?.nextCursor);
    } catch {
      // Keep what we have; the button stays so the user can retry.
    } finally {
      setBookingsLoadingMore(false);
    }
  }, [token, bookingsCursor, bookingsLoadingMore]);

  // Load bookings after sign-in; clear them on sign-out.
  useEffect(() => {
    if (token) {
      fetchBookings("initial");
    } else {
      setBookings([]);
      setBookingsCursor(null);
      setBookingsHasMore(false);
      setBookingsError("");
      bookingsLoaded.current = false;
    }
  }, [token, fetchBookings]);

  // Refresh quietly whenever the Bookings tab is opened.
  useEffect(() => {
    if (tab === "bookings" && token && bookingsLoaded.current) fetchBookings("silent");
  }, [tab, token, fetchBookings]);

  const closeShop = useCallback(() => {
    setSelectedShop(null);
    // A booking may have just been made.
    if (token) fetchBookings("silent");
  }, [token, fetchBookings]);

  // Android back: close the shop, then return to Home, then exit.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (authModalVisible) return false;
      if (selectedShop) {
        closeShop();
        return true;
      }
      if (tab !== "home") {
        setTab("home");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [selectedShop, tab, authModalVisible, closeShop]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const signOut = () => {
    setToken(null);
    setAuthUser(null);
    googleSignOut();
  };

  const upcoming = useMemo(() => {
    const now = Date.now();
    return bookings
      .filter((b) => isUpcoming(b, now))
      .sort((a, b) => (bookingStart(a)?.getTime() || 0) - (bookingStart(b)?.getTime() || 0));
  }, [bookings]);

  const savedCount = useMemo(() => Object.values(favorites).filter(Boolean).length, [favorites]);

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
          onBack={closeShop}
          onViewBookings={() => {
            closeShop();
            setTab("bookings");
          }}
        />
        {authModal}
      </SafeAreaProvider>
    );
  }

  const initials =
    ((authUser?.firstName?.[0] || "") + (authUser?.lastName?.[0] || "")).toUpperCase() || "U";

  // Keep every tab mounted so scroll position and inputs survive tab switches.
  const pane = (key: TabKey) => [styles.pane, tab !== key && styles.hidden];

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <StatusBar style="dark" />

        {/* Header */}
        <View style={styles.header}>
          <Logo />
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => (token ? setTab("settings") : setAuthModalVisible(true))}
            accessibilityRole="button"
            accessibilityLabel={token ? "Account settings" : "Sign in"}
            style={token ? styles.avatar : styles.signInBtn}
          >
            {token ? (
              <Text style={styles.avatarText}>{initials}</Text>
            ) : (
              <>
                <Ionicons name="person-outline" size={15} color={colors.primaryDark} />
                <Text style={styles.signInText}>Sign in</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.body}>
          <View style={pane("home")}>
            <HomeTab
              user={authUser}
              shops={shops}
              loading={loading}
              refreshing={refreshing}
              error={error}
              vehicle={vehicle}
              onVehicleChange={setVehicle}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              nextBooking={upcoming[0] || null}
              upcomingCount={upcoming.length}
              onRefresh={() => {
                fetchShops(true);
                if (token) fetchBookings("silent");
              }}
              onOpenShop={setSelectedShop}
              onSearchPress={() => setTab("shops")}
              onSeeAllShops={() => {
                setFilter("All");
                setTab("shops");
              }}
              onSeeBookings={() => setTab("bookings")}
            />
          </View>

          <View style={pane("shops")}>
            <ShopsTab
              shops={shops}
              loading={loading}
              refreshing={refreshing}
              error={error}
              search={search}
              onSearchChange={setSearch}
              filter={filter}
              onFilterChange={setFilter}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onRefresh={() => fetchShops(true)}
              onOpenShop={setSelectedShop}
            />
          </View>

          <View style={pane("bookings")}>
            <BookingsTab
              signedIn={!!token}
              bookings={bookings}
              loading={bookingsLoading}
              refreshing={bookingsRefreshing}
              loadingMore={bookingsLoadingMore}
              hasMore={bookingsHasMore}
              error={bookingsError}
              onRefresh={() => fetchBookings(bookings.length ? "refresh" : "initial")}
              onLoadMore={loadMoreBookings}
              onSignIn={() => setAuthModalVisible(true)}
              onFindShops={() => setTab("shops")}
            />
          </View>

          <View style={pane("settings")}>
            <SettingsTab
              user={authUser}
              signedIn={!!token}
              vehicle={vehicle}
              onVehicleChange={setVehicle}
              savedCount={savedCount}
              bookingCount={bookings.length}
              onSignIn={() => setAuthModalVisible(true)}
              onSignOut={signOut}
              onOpenSaved={() => {
                setFilter("Saved");
                setTab("shops");
              }}
              onOpenBookings={() => setTab("bookings")}
            />
          </View>
        </View>

        <TabBar active={tab} onChange={setTab} badges={{ bookings: upcoming.length }} />

        {authModal}
      </SafeAreaView>
    </SafeAreaProvider>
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
  body: { flex: 1, backgroundColor: colors.bg },
  pane: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  hidden: { display: "none" },
});
