import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import StateBox from "../components/StateBox";
import {
  BookingStatus,
  MyBooking,
  bookingShopName,
  bookingStart,
  isUpcoming,
} from "../api/booking";
import { colors, radius, shadow } from "../theme";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(d: Date | null) {
  if (!d) return "Date not set";
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatTime(raw?: string) {
  if (!raw) return "";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "";
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m.toString().padStart(2, "0")} ${ap}`;
}

export function timeRange(b: MyBooking) {
  const s = formatTime(b.timeSlot?.startingTime);
  const e = formatTime(b.timeSlot?.endingTime);
  return s && e ? `${s} – ${e}` : s || "Time not set";
}

const STATUS: Record<BookingStatus, { label: string; fg: string; bg: string }> = {
  pending: { label: "Pending", fg: colors.warning, bg: colors.warningSoft },
  confirmed: { label: "Confirmed", fg: colors.primaryDark, bg: colors.primarySoft },
  completed: { label: "Completed", fg: colors.success, bg: colors.successSoft },
  cancelled: { label: "Cancelled", fg: colors.danger, bg: colors.dangerSoft },
};

export function StatusPill({ status }: { status?: BookingStatus }) {
  const s = STATUS[status || "pending"] || STATUS.pending;
  return (
    <View style={[styles.pill, { backgroundColor: s.bg }]}>
      <Text style={[styles.pillText, { color: s.fg }]}>{s.label}</Text>
    </View>
  );
}

type Segment = "upcoming" | "past";

export default function BookingsTab({
  signedIn,
  bookings,
  loading,
  refreshing,
  loadingMore,
  hasMore,
  error,
  onRefresh,
  onLoadMore,
  onSignIn,
  onFindShops,
}: {
  signedIn: boolean;
  bookings: MyBooking[];
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string;
  onRefresh: () => void;
  onLoadMore: () => void;
  onSignIn: () => void;
  onFindShops: () => void;
}) {
  const [segment, setSegment] = useState<Segment>("upcoming");

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const up: MyBooking[] = [];
    const old: MyBooking[] = [];
    for (const b of bookings) (isUpcoming(b, now) ? up : old).push(b);
    // Soonest first for upcoming; most recent first for past.
    up.sort((a, b) => (bookingStart(a)?.getTime() || 0) - (bookingStart(b)?.getTime() || 0));
    old.sort((a, b) => (bookingStart(b)?.getTime() || 0) - (bookingStart(a)?.getTime() || 0));
    return { upcoming: up, past: old };
  }, [bookings]);

  const list = segment === "upcoming" ? upcoming : past;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        signedIn ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        ) : undefined
      }
    >
      <Text style={styles.title}>My bookings</Text>
      <Text style={styles.subtitle}>Your reserved slots and wash history</Text>

      {!signedIn ? (
        <StateBox
          icon="calendar-outline"
          title="Sign in to see your bookings"
          message="Your upcoming slots and past washes will show up here."
          actionLabel="Sign in"
          onAction={onSignIn}
        />
      ) : (
        <>
          <View style={styles.segment}>
            {(
              [
                { key: "upcoming", label: "Upcoming", count: upcoming.length },
                { key: "past", label: "Past", count: past.length },
              ] as const
            ).map((s) => {
              const active = segment === s.key;
              return (
                <TouchableOpacity
                  key={s.key}
                  activeOpacity={0.85}
                  onPress={() => setSegment(s.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={[styles.segBtn, active && styles.segBtnActive]}
                >
                  <Text style={[styles.segText, active && styles.segTextActive]}>
                    {s.label}
                    {!loading ? ` (${s.count})` : ""}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {error && bookings.length === 0 ? (
            <StateBox
              icon="cloud-offline-outline"
              tone="danger"
              title="Couldn't load bookings"
              message={error}
              actionLabel="Try again"
              onAction={onRefresh}
            />
          ) : loading ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : list.length === 0 ? (
            <StateBox
              icon={segment === "upcoming" ? "car-sport-outline" : "time-outline"}
              title={segment === "upcoming" ? "No upcoming bookings" : "No past bookings yet"}
              message={
                segment === "upcoming"
                  ? "Find a wash center and reserve a slot in under a minute."
                  : "Washes you've booked will appear here once they're done."
              }
              actionLabel={segment === "upcoming" ? "Find a wash center" : undefined}
              onAction={segment === "upcoming" ? onFindShops : undefined}
            />
          ) : (
            <View style={styles.list}>
              {list.map((b) => (
                <BookingCard key={b._id} booking={b} />
              ))}
            </View>
          )}

          {!loading && hasMore && bookings.length > 0 && (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onLoadMore}
              disabled={loadingMore}
              style={styles.moreBtn}
            >
              {loadingMore ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={styles.moreText}>Load older bookings</Text>
              )}
            </TouchableOpacity>
          )}
        </>
      )}
    </ScrollView>
  );
}

export function BookingCard({ booking: b, compact = false }: { booking: MyBooking; compact?: boolean }) {
  const services = (b.services || []).map((s) => s.name).filter(Boolean).join(", ");
  const paid = b.amountPaid || 0;
  // Balance is total − paid (older bookings can have a wrong remainingAmount of 0).
  const remaining = Math.max((b.totalPrice || 0) - paid, 0);

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.cardIcon}>
          <Ionicons name="car-sport" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.shopName} numberOfLines={1}>
            {bookingShopName(b)}
          </Text>
          <Text style={styles.bookingId}>#{b._id.slice(-8).toUpperCase()}</Text>
        </View>
        <StatusPill status={b.bookingStatus} />
      </View>

      <View style={styles.infoRow}>
        <Info icon="calendar-outline" text={formatDate(bookingStart(b))} />
        <Info icon="time-outline" text={timeRange(b)} />
      </View>

      {!compact && (
        <>
          <View style={styles.infoRow}>
            {b.vehicle ? (
              <Info
                icon="speedometer-outline"
                text={b.vehicleSubType ? `${b.vehicle} · ${b.vehicleSubType}` : b.vehicle}
              />
            ) : null}
            {b.performedBy ? <Info icon="person-outline" text={b.performedBy} /> : null}
          </View>
          {services ? (
            <Text style={styles.services} numberOfLines={2}>
              {services}
            </Text>
          ) : null}

          <View style={styles.divider} />

          <View style={styles.money}>
            <Money label="Total" value={b.totalPrice} />
            <Money label="Advance paid" value={paid} />
            <Money label="Balance at center" value={remaining} highlight={remaining > 0} />
          </View>
        </>
      )}
    </View>
  );
}

function Info({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.info}>
      <Ionicons name={icon} size={13} color={colors.muted} />
      <Text style={styles.infoText} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

function Money({ label, value, highlight }: { label: string; value?: number; highlight?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.moneyLabel}>{label}</Text>
      <Text style={[styles.moneyValue, highlight && { color: colors.warning }]}>
        ₹{Math.round(value || 0)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 32 },
  title: { fontSize: 22, fontWeight: "800", color: colors.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 13, color: colors.muted, marginTop: 4, marginBottom: 16 },

  segment: {
    flexDirection: "row",
    backgroundColor: colors.divider,
    borderRadius: radius.md,
    padding: 4,
    marginBottom: 16,
  },
  segBtn: { flex: 1, height: 38, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  segBtnActive: { backgroundColor: colors.surface, ...shadow(1) },
  segText: { fontSize: 13, fontWeight: "600", color: colors.muted },
  segTextActive: { color: colors.ink, fontWeight: "800" },

  loading: { paddingVertical: 40, alignItems: "center" },
  list: { gap: 12 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    ...shadow(1),
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  shopName: { fontSize: 15, fontWeight: "800", color: colors.ink },
  bookingId: { fontSize: 11, fontWeight: "600", color: colors.subtle, marginTop: 2, letterSpacing: 0.4 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  pillText: { fontSize: 11, fontWeight: "800" },

  infoRow: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 12 },
  info: { flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 },
  infoText: { fontSize: 13, color: colors.text, fontWeight: "600" },
  services: { fontSize: 13, color: colors.muted, marginTop: 10, lineHeight: 18 },

  divider: { height: 1, backgroundColor: colors.divider, marginVertical: 12 },
  money: { flexDirection: "row", gap: 8 },
  moneyLabel: { fontSize: 11, color: colors.muted, fontWeight: "600" },
  moneyValue: { fontSize: 15, color: colors.ink, fontWeight: "800", marginTop: 2 },

  moreBtn: {
    marginTop: 16,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  moreText: { fontSize: 14, fontWeight: "700", color: colors.primaryDark },
});
