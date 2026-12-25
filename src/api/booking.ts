import { api } from "../config/api";

export const createBooking = async (data: any, token: string) => {
  const res = await api.post("/booking/BookNow", data, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data; // { success, BookingStatus }
};

export const createOrder = async (
  data: { amount: number; currency?: string; receipt?: string; notes?: any },
  token: string
) => {
  const res = await api.post("/booking/create-order", data, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data; // { id, amount, currency, key_id }
};

export const verifyPayment = async (data: any, token: string) => {
  const res = await api.post("/booking/verifyPayment", data, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data; // { success, message, data }
};

export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";

export interface MyBooking {
  _id: string;
  shopId?: { _id?: string; ShopName?: string } | string | null;
  bookingDate?: string;
  timeSlot?: { startingTime?: string; endingTime?: string };
  services?: { id?: string; name?: string; price?: number; duration?: number }[];
  totalPrice?: number;
  vehicle?: string;
  vehicleSubType?: string;
  bookingStatus?: BookingStatus;
  paymentStatus?: "unpaid" | "partial" | "paid" | "refunded";
  paymentType?: "advance" | "full" | "cod";
  amountPaid?: number;
  amountToPay?: number;
  remainingAmount?: number;
  performedBy?: string;
  createdAt?: string;
}

// Newest first. Pass the previous page's nextCursor as lastDate to load more.
export const getMyBookings = async (
  token: string,
  opts: { limit?: number; lastDate?: string | null } = {}
) => {
  const res = await api.post(
    "/booking/myBookings",
    { limit: opts.limit ?? 20, ...(opts.lastDate ? { lastDate: opts.lastDate } : {}) },
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return res.data as { success: boolean; bookings: MyBooking[]; nextCursor: string | null };
};

export function bookingStart(b: MyBooking): Date | null {
  const raw = b.timeSlot?.startingTime || b.bookingDate;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

// Upcoming = not finished/cancelled and the slot hasn't ended yet.
export function isUpcoming(b: MyBooking, now = Date.now()): boolean {
  if (b.bookingStatus === "cancelled" || b.bookingStatus === "completed") return false;
  const end = b.timeSlot?.endingTime ? new Date(b.timeSlot.endingTime) : bookingStart(b);
  return !!end && !isNaN(end.getTime()) && end.getTime() >= now;
}

export function bookingShopName(b: MyBooking): string {
  if (b.shopId && typeof b.shopId === "object" && b.shopId.ShopName) return b.shopId.ShopName;
  return "Wash center";
}
