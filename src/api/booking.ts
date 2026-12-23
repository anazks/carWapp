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
