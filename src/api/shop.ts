import { api } from "../config/api";

export const getShopDetails = async (shopId: string) => {
  const res = await api.post("/shop/viewSigleShop", { id: shopId });
  return res.data; // { success, message, data: [shop] }
};

export const getShopServices = async (shopId: string) => {
  const res = await api.get(`/shop/viewSingleShopService/${shopId}`);
  return res.data; // { success, message, data: services[] }
};

export const getAvailableSlots = async (
  shopId: string,
  bookingDate: string,
  vehicle: string
) => {
  const res = await api.post("/booking/fetchAllAvailableTimeSlots", {
    shopId,
    bookingDate,
    vehicle,
  });
  return res.data; // { success, availableSlots: { success, schedule } }
};
