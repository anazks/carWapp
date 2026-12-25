import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { getAvailableSlots, getShopDetails, getShopServices } from "../api/shop";
import { createBooking, createOrder, verifyPayment } from "../api/booking";
import { AuthUser } from "../api/auth";
import RazorpayCheckoutModal, { RazorpaySuccessPayload } from "../components/RazorpayCheckoutModal";
import { colors, radius, shadow, SLOT_FEE } from "../theme";
import { CATEGORY_LABEL, priceFor, shopCategories, subTypeLabel, type Category } from "../utils/vehiclePricing";

export interface ShopSummary {
  _id: string;
  ShopName: string;
  City?: string;
  ExactLocation?: string;
  ProfileImage?: string;
  media?: { url?: string; title?: string }[];
  IsPremium?: boolean;
  Timing?: string;
  Mobile?: number | string;
  distance?: number; // metres from the user, when known
  vehicleCategories?: { category: string; enabled?: boolean; subTypes?: { name: string; note?: string }[] }[];
}

interface ShopService {
  _id: string;
  ServiceName: string;
  Rate: string | number;
  duration: number;
  vehicleType?: string[];
  prices?: { category: Category; subType: string; price: number }[];
}

interface TimeSlot {
  time: string;
  availableSlots: number;
}

export type VehicleType = "Car" | "Bike" | "Heavy Vehicle";

const VEHICLES: {
  key: VehicleType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "Car", label: "Car", icon: "car-sport-outline" },
  { key: "Bike", label: "Bike", icon: "bicycle-outline" },
  { key: "Heavy Vehicle", label: "Heavy", icon: "bus-outline" },
];

function getNext7Days() {
  const days: { iso: string; dayShort: string; dateNum: string; monthShort: string; long: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    days.push({
      iso: `${yyyy}-${mm}-${dd}`,
      dayShort:
        i === 0 ? "Today" : i === 1 ? "Tmrw" : d.toLocaleDateString("en-IN", { weekday: "short" }),
      dateNum: String(d.getDate()),
      monthShort: d.toLocaleDateString("en-IN", { month: "short" }),
      long: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
    });
  }
  return days;
}

interface Confirmation {
  bookingId: string;
  dateLabel: string;
  time: string;
  paid: number;
  remaining: number;
  services: string[];
}

export default function ShopDetailsScreen({
  shop: initialShop,
  token,
  user,
  initialVehicle = "Car",
  isFavorite = false,
  onToggleFavorite,
  onRequireAuth,
  onBack,
  onViewBookings,
}: {
  shop: ShopSummary;
  token: string | null;
  user: AuthUser | null;
  initialVehicle?: VehicleType;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onRequireAuth: () => void;
  onBack: () => void;
  onViewBookings?: () => void;
}) {
  const [shop, setShop] = useState<ShopSummary>(initialShop);
  const [servicesRaw, setServicesRaw] = useState<ShopService[]>([]);
  const [loading, setLoading] = useState(true);

  const [vehicle, setVehicle] = useState<VehicleType>(initialVehicle);
  const [vehicleSubType, setVehicleSubType] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const days = useMemo(() => getNext7Days(), []);
  const [selectedDate, setSelectedDate] = useState<string>(days[0].iso);
  const [selectedTime, setSelectedTime] = useState<string>("");

  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slots, setSlots] = useState<{ morning: TimeSlot[]; afternoon: TimeSlot[] }>({
    morning: [],
    afternoon: [],
  });

  const [paymentOption, setPaymentOption] = useState<"slot" | "full">("slot");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [checkoutState, setCheckoutState] = useState<{
    visible: boolean;
    razorpayKey: string;
    orderId: string;
    amountPaise: number;
    bookingId: string;
    amountInr: number;
    remainingAmount: number;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadShopAndServices = async () => {
      try {
        setLoading(true);
        const [detailsRes, servicesRes] = await Promise.all([
          getShopDetails(initialShop._id).catch(() => null),
          getShopServices(initialShop._id).catch(() => null),
        ]);
        if (!mounted) return;
        if (detailsRes?.data?.[0]) setShop(detailsRes.data[0]);
        if (servicesRes?.data && Array.isArray(servicesRes.data)) {
          setServicesRaw(servicesRes.data);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadShopAndServices();
    return () => {
      mounted = false;
    };
  }, [initialShop._id]);

  const fetchSlots = useCallback(
    async (dateStr: string, veh: VehicleType) => {
      try {
        setSlotsLoading(true);
        const res = await getAvailableSlots(initialShop._id, dateStr, veh);
        const schedule = res?.availableSlots?.schedule;
        if (schedule?.slots) {
          setSlots({
            morning: schedule.slots.morning || [],
            afternoon: schedule.slots.afternoon || [],
          });
        } else {
          setSlots({ morning: [], afternoon: [] });
        }
      } catch {
        setSlots({ morning: [], afternoon: [] });
      } finally {
        setSlotsLoading(false);
      }
    },
    [initialShop._id]
  );

  useEffect(() => {
    fetchSlots(selectedDate, vehicle);
    setSelectedTime("");
  }, [selectedDate, vehicle, fetchSlots]);

  // Vehicle categories this center accepts (all three for older shops)
  const categories = useMemo(() => {
    const enabled = shopCategories(shop).filter((c) => c.enabled);
    return enabled.length > 0 ? enabled : shopCategories(null);
  }, [shop]);
  const vehicleOptions = useMemo(
    () => VEHICLES.filter((v) => categories.some((c) => c.category === v.key)),
    [categories]
  );
  const currentCategory = categories.find((c) => c.category === vehicle);
  const subTypes = currentCategory?.subTypes || [];
  const needsSubType = subTypes.length > 0 && !vehicleSubType;
  const vehicleLabel = useMemo(() => {
    const st = subTypes.find((x) => x.name === vehicleSubType);
    return st ? `${vehicle} · ${subTypeLabel(st)}` : vehicle;
  }, [subTypes, vehicle, vehicleSubType]);

  // If the center doesn't wash the default vehicle, switch to one it does.
  useEffect(() => {
    if (!categories.some((c) => c.category === vehicle)) {
      setVehicle(categories[0].category as VehicleType);
      setVehicleSubType("");
      setSelectedIds([]);
    }
  }, [categories, vehicle]);

  // Price for the chosen vehicle; services that don't cover it are hidden.
  const vehicleServices = useMemo(() => {
    return servicesRaw
      .map((s) => ({ ...s, price: priceFor(s, vehicle, vehicleSubType) }))
      .filter((s): s is ShopService & { price: number } => s.price !== null);
  }, [servicesRaw, vehicle, vehicleSubType]);

  const fromPrice = useCallback(
    (subType: string) => {
      const list = servicesRaw
        .map((s) => priceFor(s, vehicle, subType))
        .filter((p): p is number => p !== null);
      return list.length > 0 ? Math.min(...list) : null;
    },
    [servicesRaw, vehicle]
  );

  const selectedServices = useMemo(
    () => vehicleServices.filter((s) => selectedIds.includes(s._id)),
    [vehicleServices, selectedIds]
  );

  const totals = useMemo(() => {
    return selectedServices.reduce(
      (acc, s) => ({
        price: acc.price + s.price,
        duration: acc.duration + (Number(s.duration) || 30),
      }),
      { price: 0, duration: 0 }
    );
  }, [selectedServices]);

  useEffect(() => {
    if (selectedServices.length === 0 && paymentOption === "full") setPaymentOption("slot");
  }, [selectedServices.length, paymentOption]);

  const toggleService = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleVehicleChange = (v: VehicleType) => {
    if (v === vehicle) return;
    setVehicle(v);
    setVehicleSubType("");
    setSelectedIds([]);
  };

  // Prices depend on the sub-type, so the selection is cleared when it changes.
  const handleSubTypeChange = (name: string) => {
    if (name === vehicleSubType) return;
    setVehicleSubType(name);
    setSelectedIds([]);
  };

  const parseTimeToMinutes = (timeStr: string) => {
    const [timePart, period] = timeStr.split(" ");
    const [hRaw, m] = timePart.split(":").map(Number);
    let h = hRaw;
    if (period === "PM" && h !== 12) h += 12;
    if (period === "AM" && h === 12) h = 0;
    return h * 60 + m;
  };

  const handleConfirm = async () => {
    if (needsSubType) {
      Alert.alert("Pick your vehicle type", "Choose your vehicle type so we can show the right price.");
      return;
    }
    if (selectedServices.length === 0) {
      Alert.alert("Select a service", "Please choose at least one wash service.");
      return;
    }
    if (!selectedTime) {
      Alert.alert("Select a time slot", "Please choose an available time slot.");
      return;
    }
    if (!token) {
      onRequireAuth();
      return;
    }

    try {
      setBookingBusy(true);
      const startMinutes = parseTimeToMinutes(selectedTime);
      const startDate = new Date(`${selectedDate}T00:00:00`);
      startDate.setHours(Math.floor(startMinutes / 60), startMinutes % 60, 0, 0);
      const endDate = new Date(startDate);
      endDate.setMinutes(endDate.getMinutes() + totals.duration);

      // Advance only: ₹50 (or the total if the wash costs less); the rest is paid at the center.
      const amountToPay = Math.min(SLOT_FEE, totals.price);
      const remainingAmount = Math.max(totals.price - amountToPay, 0);

      // 1. Create booking
      const bookingRes = await createBooking(
        {
          userId: user?._id || user?.id,
          shopId: shop._id,
          serviceIds: selectedServices.map((s) => s._id),
          services: selectedServices.map((s) => ({
            id: s._id,
            name: s.ServiceName,
            price: s.price,
            duration: Number(s.duration) || 30,
          })),
          bookingDate: selectedDate,
          timeSlot: {
            startingTime: startDate.toISOString(),
            endingTime: endDate.toISOString(),
          },
          totalPrice: totals.price,
          totalDuration: totals.duration,
          paymentType: "full",
          amountToPay,
          remainingAmount,
          currency: "INR",
          serviceType: "center",
          vehicle,
          vehicleSubType,
          status: "pending",
          originalPaymentOption: paymentOption,
        },
        token
      );

      const bookingId = bookingRes?.BookingStatus?._id;
      if (!bookingRes?.success || !bookingId) {
        throw new Error(bookingRes?.message || "Failed to create booking.");
      }

      // 2. Create Razorpay order
      const orderRes = await createOrder(
        {
          amount: amountToPay,
          currency: "INR",
          receipt: `booking-${bookingId}`,
        },
        token
      );

      if (!orderRes?.id) {
        throw new Error(orderRes?.details || "Failed to create Razorpay order.");
      }

      const razorpayKey =
        orderRes.key_id ||
        process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID ||
        "rzp_test_UAFjx642l5SmEk";

      setCheckoutState({
        visible: true,
        razorpayKey,
        orderId: orderRes.id,
        amountPaise: orderRes.amount || amountToPay * 100,
        bookingId,
        amountInr: amountToPay,
        remainingAmount,
      });
    } catch (err: any) {
      const serverMsg =
        err?.response?.data?.details ||
        err?.response?.data?.message ||
        err?.response?.data?.error;
      console.error(
        "Booking/Order error:",
        err?.message,
        err?.config?.baseURL,
        err?.config?.url,
        err?.response?.status,
        err?.response?.data
      );
      Alert.alert(
        "Booking failed",
        serverMsg || err?.message || "We couldn't start the payment. Please try again."
      );
    } finally {
      setBookingBusy(false);
    }
  };

  const handlePaymentSuccess = async (payload: RazorpaySuccessPayload) => {
    if (!checkoutState || !token) return;
    const current = checkoutState;
    setCheckoutState(null);
    try {
      setBookingBusy(true);
      const verifyRes = await verifyPayment(
        {
          razorpay_order_id: payload.razorpay_order_id,
          razorpay_payment_id: payload.razorpay_payment_id,
          razorpay_signature: payload.razorpay_signature,
          email: user?.email || "customer@example.com",
          amount: current.amountInr,
          currency: "INR",
          bookingId: current.bookingId,
          paymentType: "full",
          remainingAmount: current.remainingAmount,
          totalPrice: totals.price,
          originalPaymentOption: paymentOption,
        },
        token
      );
      if (!verifyRes?.success) {
        throw new Error(verifyRes?.message || "Payment verification failed.");
      }
      setConfirmation({
        bookingId: current.bookingId,
        dateLabel: days.find((d) => d.iso === selectedDate)?.long || selectedDate,
        time: selectedTime,
        paid: current.amountInr,
        remaining: current.remainingAmount,
        services: selectedServices.map((s) => s.ServiceName),
      });
      fetchSlots(selectedDate, vehicle);
      setSelectedTime("");
      setSelectedIds([]);
    } catch (err: any) {
      Alert.alert(
        "Verification failed",
        err?.response?.data?.message || err?.message || "Please contact support."
      );
    } finally {
      setBookingBusy(false);
    }
  };

  const coverUrl = shop.media?.[0]?.url || shop.ProfileImage;
  const gallery = (shop.media || []).slice(1, 6).filter((m) => m.url);
  const location = [shop.ExactLocation, shop.City].filter(Boolean).join(", ");

  const hasServices = selectedServices.length > 0;
  const hasTime = !!selectedTime;
  const payNow = hasServices ? Math.min(SLOT_FEE, totals.price) : SLOT_FEE;
  const payLater = Math.max(totals.price - payNow, 0);

  const dockLabel = !hasServices
    ? "Select a service"
    : !hasTime
    ? "Pick a time slot"
    : !token
    ? "Sign in to book"
    : `Pay ₹${payNow} & book`;

  const renderSlots = (list: TimeSlot[], prefix: string) => (
    <View style={styles.slotGrid}>
      {list.map((s) => {
        const active = selectedTime === s.time;
        const full = Number(s.availableSlots) <= 0;
        const few = !full && Number(s.availableSlots) <= 2;
        return (
          <TouchableOpacity
            key={`${prefix}-${s.time}`}
            activeOpacity={0.85}
            disabled={full}
            onPress={() => setSelectedTime(s.time)}
            accessibilityState={{ selected: active, disabled: full }}
            style={[
              styles.slotPill,
              active && styles.slotPillActive,
              full && styles.slotPillFull,
            ]}
          >
            <Text
              style={[
                styles.slotTime,
                active && styles.textWhite,
                full && styles.slotTimeFull,
              ]}
            >
              {s.time}
            </Text>
            <Text
              style={[
                styles.slotLeft,
                few && { color: colors.warning },
                active && styles.slotLeftActive,
                full && { color: colors.subtle },
              ]}
            >
              {full ? "Full" : `${s.availableSlots} left`}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={styles.heroWrap}>
          {coverUrl ? (
            <Image source={{ uri: coverUrl }} style={styles.heroImage} resizeMode="cover" />
          ) : (
            <View style={styles.heroPlaceholder}>
              <Ionicons name="car-sport" size={64} color={colors.primaryTint} />
            </View>
          )}
          <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="heroScrim" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#0f172a" stopOpacity="0.45" />
                <Stop offset="0.4" stopColor="#0f172a" stopOpacity="0" />
                <Stop offset="1" stopColor="#0f172a" stopOpacity="0.25" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#heroScrim)" />
          </Svg>

          <SafeAreaView edges={["top"]} style={styles.heroControls}>
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.85}
              accessibilityLabel="Go back"
              style={styles.circleBtn}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </TouchableOpacity>
            {onToggleFavorite && (
              <TouchableOpacity
                onPress={onToggleFavorite}
                activeOpacity={0.85}
                accessibilityLabel={isFavorite ? "Remove from saved" : "Save center"}
                style={styles.circleBtn}
              >
                <Ionicons
                  name={isFavorite ? "heart" : "heart-outline"}
                  size={20}
                  color={isFavorite ? "#ef4444" : colors.ink}
                />
              </TouchableOpacity>
            )}
          </SafeAreaView>
        </View>

        {/* Identity card */}
        <View style={styles.identityCard}>
          <View style={styles.badgeRow}>
            <View style={styles.verifiedPill}>
              <Ionicons name="checkmark-circle" size={13} color={colors.success} />
              <Text style={styles.verifiedText}>Verified center</Text>
            </View>
            {shop.IsPremium && (
              <View style={styles.proPill}>
                <Ionicons name="sparkles" size={11} color={colors.gold} />
                <Text style={styles.proText}>PRO PARTNER</Text>
              </View>
            )}
          </View>

          <Text style={styles.shopTitle}>{shop.ShopName}</Text>

          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={15} color={colors.muted} />
            <Text style={styles.metaText} numberOfLines={2}>
              {location || "Location not listed"}
            </Text>
          </View>

          <View style={styles.actionRow}>
            {shop.Timing ? (
              <View style={styles.actionChip}>
                <Ionicons name="time-outline" size={15} color={colors.primaryDark} />
                <Text style={styles.actionText}>{shop.Timing}</Text>
              </View>
            ) : null}
            {shop.Mobile ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => Linking.openURL(`tel:${shop.Mobile}`)}
                style={styles.actionChip}
              >
                <Ionicons name="call-outline" size={15} color={colors.primaryDark} />
                <Text style={styles.actionText}>Call</Text>
              </TouchableOpacity>
            ) : null}
            {location ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() =>
                  Linking.openURL(
                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${shop.ShopName} ${location}`
                    )}`
                  )
                }
                style={styles.actionChip}
              >
                <Ionicons name="navigate-outline" size={15} color={colors.primaryDark} />
                <Text style={styles.actionText}>Directions</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {gallery.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.galleryRow}
          >
            {gallery.map((g, idx) => (
              <Image key={idx} source={{ uri: g.url }} style={styles.galleryImg} resizeMode="cover" />
            ))}
          </ScrollView>
        )}

        {/* Step 1: Vehicle */}
        <Section step={1} title="Vehicle type" done={!needsSubType}>
          <View style={styles.segmentWrap}>
            {vehicleOptions.map((v) => {
              const active = vehicle === v.key;
              return (
                <TouchableOpacity
                  key={v.key}
                  activeOpacity={0.85}
                  onPress={() => handleVehicleChange(v.key)}
                  accessibilityState={{ selected: active }}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                >
                  <Ionicons name={v.icon} size={18} color={active ? colors.primary : colors.muted} />
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {v.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {subTypes.length > 0 && (
            <View style={{ marginTop: 12 }}>
              <Text style={styles.subTypeLabel}>
                Which {CATEGORY_LABEL[vehicle as Category].toLowerCase()} do you have?
              </Text>
              <View style={styles.subTypeGrid}>
                {subTypes.map((st) => {
                  const active = vehicleSubType === st.name;
                  const from = fromPrice(st.name);
                  return (
                    <TouchableOpacity
                      key={st.name}
                      activeOpacity={0.85}
                      onPress={() => handleSubTypeChange(st.name)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      style={[styles.subTypeChip, active && styles.subTypeChipActive]}
                    >
                      <Text
                        style={[styles.subTypeName, active && styles.subTypeNameActive]}
                        numberOfLines={1}
                      >
                        {st.name}
                      </Text>
                      <Text style={styles.subTypeMeta} numberOfLines={1}>
                        {[st.note, from !== null ? `from ₹${from}` : ""].filter(Boolean).join(" · ")}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </Section>

        {/* Step 2: Services */}
        <Section
          step={2}
          title="Services"
          done={hasServices}
          right={
            hasServices ? (
              <Text style={styles.sectionHint}>{selectedServices.length} selected</Text>
            ) : (
              <Text style={styles.sectionHint}>Choose one or more</Text>
            )
          }
        >
          {loading ? (
            <View style={{ gap: 8 }}>
              {[0, 1].map((i) => (
                <View key={i} style={[styles.serviceCard, { height: 64, opacity: 0.5 }]} />
              ))}
            </View>
          ) : needsSubType ? (
            <EmptyNote
              icon="car-sport-outline"
              text={`Pick your ${vehicle === "Heavy Vehicle" ? "vehicle" : vehicle.toLowerCase()} type above to see prices.`}
            />
          ) : vehicleServices.length === 0 ? (
            <EmptyNote
              icon="construct-outline"
              text={`This center hasn't listed ${vehicle === "Heavy Vehicle" ? "heavy vehicle" : vehicle.toLowerCase()} services yet.`}
            />
          ) : (
            <View style={styles.serviceList}>
              {vehicleServices.map((svc) => {
                const picked = selectedIds.includes(svc._id);
                return (
                  <TouchableOpacity
                    key={svc._id}
                    activeOpacity={0.85}
                    onPress={() => toggleService(svc._id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: picked }}
                    style={[styles.serviceCard, picked && styles.serviceCardActive]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.serviceTitle}>{svc.ServiceName}</Text>
                      <View style={styles.durRow}>
                        <Ionicons name="time-outline" size={12} color={colors.muted} />
                        <Text style={styles.durText}>{svc.duration} min</Text>
                      </View>
                    </View>
                    <Text style={styles.serviceRate}>₹{svc.price}</Text>
                    <View style={[styles.checkbox, picked && styles.checkboxActive]}>
                      {picked && <Ionicons name="checkmark" size={14} color="#fff" />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </Section>

        {/* Step 3: Date & time */}
        <Section step={3} title="Date & time" done={hasTime}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.calendarRow}
          >
            {days.map((d) => {
              const active = selectedDate === d.iso;
              return (
                <TouchableOpacity
                  key={d.iso}
                  activeOpacity={0.85}
                  onPress={() => setSelectedDate(d.iso)}
                  accessibilityState={{ selected: active }}
                  style={[styles.calCard, active && styles.calCardActive]}
                >
                  <Text style={[styles.calDay, active && styles.calTextLight]}>{d.dayShort}</Text>
                  <Text style={[styles.calNum, active && styles.textWhite]}>{d.dateNum}</Text>
                  <Text style={[styles.calMonth, active && styles.calTextLight]}>
                    {d.monthShort}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {slotsLoading ? (
            <View style={styles.slotsLoading}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.slotsLoadingText}>Checking live availability…</Text>
            </View>
          ) : slots.morning.length === 0 && slots.afternoon.length === 0 ? (
            <EmptyNote
              icon="calendar-clear-outline"
              text="No open slots on this day. Try another date."
            />
          ) : (
            <View style={styles.slotGroups}>
              {slots.morning.length > 0 && (
                <View>
                  <View style={styles.periodHeader}>
                    <Ionicons name="sunny-outline" size={14} color={colors.warning} />
                    <Text style={styles.periodLabel}>Morning</Text>
                  </View>
                  {renderSlots(slots.morning, "m")}
                </View>
              )}
              {slots.afternoon.length > 0 && (
                <View>
                  <View style={styles.periodHeader}>
                    <Ionicons name="partly-sunny-outline" size={14} color={colors.primary} />
                    <Text style={styles.periodLabel}>Afternoon & evening</Text>
                  </View>
                  {renderSlots(slots.afternoon, "a")}
                </View>
              )}
            </View>
          )}
        </Section>

        {/* Step 4: Payment */}
        <Section step={4} title="Payment" done={hasServices && hasTime}>
          <View style={{ gap: 10 }}>
            <PayOption
              active
              onPress={() => setPaymentOption("slot")}
              title={`Advance to reserve · ₹${payNow}`}
              subtitle={
                hasServices
                  ? payLater > 0
                    ? `Pay ₹${payNow} now, balance ₹${payLater} at the center`
                    : "Nothing more to pay at the center"
                  : "Pay the balance at the center"
              }
              tag="Advance only"
            />
          </View>

          {hasServices && (
            <View style={styles.summary}>
              {selectedServices.map((s) => (
                <View key={s._id} style={styles.summaryRow}>
                  <Text style={styles.summaryLabel} numberOfLines={1}>
                    {s.ServiceName}
                  </Text>
                  <Text style={styles.summaryValue}>₹{s.price}</Text>
                </View>
              ))}
              <View style={styles.summaryDivider} />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryTotalLabel}>Total</Text>
                <Text style={styles.summaryTotalValue}>₹{totals.price}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Pay now</Text>
                <Text style={[styles.summaryValue, { color: colors.primaryDark }]}>₹{payNow}</Text>
              </View>
              {payLater > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Pay at center</Text>
                  <Text style={styles.summaryValue}>₹{payLater}</Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.secureRow}>
            <Ionicons name="lock-closed" size={12} color={colors.muted} />
            <Text style={styles.secureText}>Secure payment by Razorpay</Text>
          </View>
        </Section>
      </ScrollView>

      {/* Bottom dock */}
      <View style={styles.dock}>
        <View style={{ flex: 1 }}>
          <Text style={styles.dockSub} numberOfLines={1}>
            {hasServices
              ? `${selectedServices.length} service${selectedServices.length > 1 ? "s" : ""} · ${totals.duration} min${hasTime ? ` · ${selectedTime}` : ""}`
              : "No services selected"}
          </Text>
          <Text style={styles.dockPrice}>
            ₹{hasServices ? payNow : 0}
            {hasServices && paymentOption === "slot" && (
              <Text style={styles.dockPriceNote}> now</Text>
            )}
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleConfirm}
          disabled={bookingBusy}
          style={[styles.dockBtn, (!hasServices || !hasTime) && styles.dockBtnIdle]}
        >
          {bookingBusy ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <>
              <Text style={[styles.dockBtnText, (!hasServices || !hasTime) && styles.dockBtnTextIdle]}>
                {dockLabel}
              </Text>
              {hasServices && hasTime && (
                <Ionicons name="arrow-forward" size={16} color="#ffffff" />
              )}
            </>
          )}
        </TouchableOpacity>
      </View>

      {checkoutState && (
        <RazorpayCheckoutModal
          visible={checkoutState.visible}
          razorpayKey={checkoutState.razorpayKey}
          orderId={checkoutState.orderId}
          amountPaise={checkoutState.amountPaise}
          shopName={shop.ShopName}
          description={`Booking #${checkoutState.bookingId} - ${vehicleLabel}`}
          prefill={{
            name: user?.firstName || "Customer",
            email: user?.email || "customer@example.com",
            contact: user?.mobileNo || "9999999999",
          }}
          onSuccess={handlePaymentSuccess}
          onFailure={(msg) => {
            setCheckoutState(null);
            Alert.alert("Payment failed", msg);
          }}
          onClose={() => setCheckoutState(null)}
        />
      )}

      {/* Booking confirmed */}
      <Modal
        visible={!!confirmation}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmation(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.successCard}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark" size={34} color="#fff" />
            </View>
            <Text style={styles.successTitle}>Booking confirmed</Text>
            <Text style={styles.successSub}>
              See you at {shop.ShopName}. Show this booking ID at the counter.
            </Text>

            {confirmation && (
              <View style={styles.successDetails}>
                <DetailRow icon="calendar-outline" label="Date" value={confirmation.dateLabel} />
                <DetailRow icon="time-outline" label="Time" value={confirmation.time} />
                <DetailRow
                  icon="sparkles-outline"
                  label="Services"
                  value={confirmation.services.join(", ")}
                />
                <DetailRow icon="card-outline" label="Paid" value={`₹${confirmation.paid}`} />
                {confirmation.remaining > 0 && (
                  <DetailRow
                    icon="wallet-outline"
                    label="Pay at center"
                    value={`₹${confirmation.remaining}`}
                  />
                )}
                <DetailRow
                  icon="receipt-outline"
                  label="Booking ID"
                  value={`#${confirmation.bookingId.slice(-8).toUpperCase()}`}
                />
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => setConfirmation(null)}
              style={styles.successBtn}
            >
              <Text style={styles.successBtnText}>Done</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setConfirmation(null);
                if (onViewBookings) onViewBookings();
                else onBack();
              }}
              style={{ paddingVertical: 10 }}
            >
              <Text style={styles.successLink}>
                {onViewBookings ? "View my bookings" : "Back to wash centers"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Section({
  step,
  title,
  done,
  right,
  children,
}: {
  step: number;
  title: string;
  done?: boolean;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHead}>
        <View style={[styles.stepDot, done && styles.stepDotDone]}>
          {done ? (
            <Ionicons name="checkmark" size={12} color="#fff" />
          ) : (
            <Text style={styles.stepNum}>{step}</Text>
          )}
        </View>
        <Text style={styles.sectionHeading}>{title}</Text>
        <View style={{ flex: 1 }} />
        {right}
      </View>
      {children}
    </View>
  );
}

function PayOption({
  active,
  disabled,
  onPress,
  title,
  subtitle,
  tag,
}: {
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
  title: string;
  subtitle: string;
  tag?: string;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: active, disabled }}
      style={[styles.payCard, active && styles.payCardActive, disabled && { opacity: 0.5 }]}
    >
      <View style={[styles.radio, active && styles.radioActive]}>
        {active && <View style={styles.radioDot} />}
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={styles.payTitle}>{title}</Text>
          {tag && (
            <View style={styles.payTag}>
              <Text style={styles.payTagText}>{tag}</Text>
            </View>
          )}
        </View>
        <Text style={styles.paySub}>{subtitle}</Text>
      </View>
    </TouchableOpacity>
  );
}

function EmptyNote({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.emptyBox}>
      <Ionicons name={icon} size={22} color={colors.subtle} />
      <Text style={styles.emptyNote}>{text}</Text>
    </View>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={15} color={colors.muted} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  scroll: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { paddingBottom: 24 },
  textWhite: { color: "#fff" },

  heroWrap: { height: 240, width: "100%", backgroundColor: colors.ink },
  heroImage: { width: "100%", height: "100%" },
  heroPlaceholder: {
    flex: 1,
    backgroundColor: "#134e4a",
    alignItems: "center",
    justifyContent: "center",
  },
  heroControls: {
    position: "absolute",
    top: 8,
    left: 16,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
    ...shadow(2),
  },

  identityCard: {
    marginTop: -36,
    marginHorizontal: 16,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: 18,
    ...shadow(3),
  },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.successSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  verifiedText: { fontSize: 11, fontWeight: "700", color: colors.success },
  proPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.goldSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  proText: { fontSize: 10, fontWeight: "800", color: colors.gold, letterSpacing: 0.4 },
  shopTitle: {
    marginTop: 10,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.4,
  },
  metaRow: { marginTop: 6, flexDirection: "row", alignItems: "flex-start", gap: 5 },
  metaText: { flex: 1, fontSize: 14, color: colors.muted, lineHeight: 20 },
  actionRow: { marginTop: 14, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: radius.pill,
  },
  actionText: { fontSize: 13, fontWeight: "700", color: colors.primaryDark },

  galleryRow: { paddingHorizontal: 16, paddingTop: 14, gap: 10 },
  galleryImg: { width: 120, height: 84, borderRadius: radius.md, backgroundColor: colors.border },

  sectionCard: {
    marginHorizontal: 16,
    marginTop: 14,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  sectionHeading: { fontSize: 16, fontWeight: "800", color: colors.ink },
  sectionHint: { fontSize: 12, fontWeight: "600", color: colors.muted },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.divider,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepNum: { fontSize: 12, fontWeight: "800", color: colors.muted },

  segmentWrap: {
    flexDirection: "row",
    backgroundColor: colors.divider,
    padding: 4,
    borderRadius: radius.md + 2,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: radius.md - 2,
  },
  segmentBtnActive: { backgroundColor: colors.surface, ...shadow(1) },
  segmentText: { fontSize: 14, fontWeight: "600", color: colors.muted },
  subTypeLabel: { fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 8 },
  subTypeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  subTypeChip: {
    flexBasis: "47%",
    flexGrow: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  subTypeChipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  subTypeName: { fontSize: 14, fontWeight: "700", color: colors.ink },
  subTypeNameActive: { color: colors.primaryDark },
  subTypeMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  segmentTextActive: { color: colors.ink, fontWeight: "800" },

  serviceList: { gap: 10 },
  serviceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  serviceCardActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  serviceTitle: { fontSize: 15, fontWeight: "700", color: colors.ink },
  durRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  durText: { fontSize: 12, color: colors.muted },
  serviceRate: { fontSize: 16, fontWeight: "800", color: colors.ink },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxActive: { backgroundColor: colors.primary, borderColor: colors.primary },

  calendarRow: { gap: 8, paddingBottom: 16 },
  calCard: {
    width: 62,
    paddingVertical: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
  },
  calCardActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  calDay: { fontSize: 11, fontWeight: "700", color: colors.muted },
  calNum: { fontSize: 20, fontWeight: "800", color: colors.ink, marginVertical: 2 },
  calMonth: { fontSize: 10, fontWeight: "600", color: colors.muted },
  calTextLight: { color: colors.primaryBorder },

  slotsLoading: { paddingVertical: 20, alignItems: "center", gap: 8 },
  slotsLoadingText: { fontSize: 13, color: colors.muted },
  emptyBox: {
    alignItems: "center",
    paddingVertical: 18,
    paddingHorizontal: 12,
    gap: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
  },
  emptyNote: { fontSize: 13, color: colors.muted, textAlign: "center", lineHeight: 19 },

  slotGroups: { gap: 16 },
  periodHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 },
  periodLabel: { fontSize: 13, fontWeight: "700", color: colors.text },
  slotGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slotPill: {
    width: "31.5%",
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    backgroundColor: colors.surface,
  },
  slotPillActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  slotPillFull: { backgroundColor: colors.surfaceAlt, borderStyle: "dashed" },
  slotTime: { fontSize: 13, fontWeight: "800", color: colors.ink },
  slotTimeFull: { color: colors.subtle, textDecorationLine: "line-through" },
  slotLeft: { fontSize: 11, fontWeight: "600", color: colors.primary, marginTop: 2 },
  slotLeftActive: { color: colors.primaryBorder },

  payCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  payCardActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  radio: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.primary },
  payTitle: { fontSize: 15, fontWeight: "700", color: colors.ink },
  paySub: { fontSize: 12, color: colors.muted, marginTop: 3 },
  payTag: {
    backgroundColor: colors.goldSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  payTagText: { fontSize: 10, fontWeight: "800", color: colors.gold },

  summary: {
    marginTop: 14,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    gap: 8,
  },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  summaryLabel: { flex: 1, fontSize: 13, color: colors.text },
  summaryValue: { fontSize: 13, fontWeight: "700", color: colors.ink },
  summaryDivider: { height: 1, backgroundColor: colors.border, marginVertical: 2 },
  summaryTotalLabel: { fontSize: 14, fontWeight: "800", color: colors.ink },
  summaryTotalValue: { fontSize: 14, fontWeight: "800", color: colors.ink },
  secureRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 14,
  },
  secureText: { fontSize: 12, color: colors.muted },

  dock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  dockSub: { fontSize: 12, color: colors.muted, fontWeight: "500" },
  dockPrice: { fontSize: 22, fontWeight: "800", color: colors.ink, marginTop: 2 },
  dockPriceNote: { fontSize: 13, fontWeight: "600", color: colors.muted },
  dockBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    height: 52,
    minWidth: 170,
    borderRadius: radius.lg,
  },
  dockBtnIdle: { backgroundColor: colors.divider },
  dockBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
  dockBtnTextIdle: { color: colors.muted },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  successCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
  },
  successIcon: {
    width: 68,
    height: 68,
    borderRadius: radius.pill,
    backgroundColor: colors.success,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 6,
    borderColor: colors.successSoft,
  },
  successTitle: { marginTop: 14, fontSize: 20, fontWeight: "800", color: colors.ink },
  successSub: {
    marginTop: 6,
    fontSize: 13,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 19,
  },
  successDetails: {
    alignSelf: "stretch",
    marginTop: 18,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceAlt,
    gap: 10,
  },
  detailRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  detailLabel: { width: 96, fontSize: 13, color: colors.muted },
  detailValue: { flex: 1, fontSize: 13, fontWeight: "700", color: colors.ink, textAlign: "right" },
  successBtn: {
    alignSelf: "stretch",
    marginTop: 20,
    height: 50,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  successBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
  successLink: { fontSize: 14, fontWeight: "700", color: colors.primaryDark },
});
