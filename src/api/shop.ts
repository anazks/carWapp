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

export interface NearbyResult<T> {
  shops: T[];
  radiusKm: number;
}

// Shops within radiusKm (1–100) of the user, closest first. `distance` is in metres.
export const findNearbyShops = async <T = any>(
  lat: number,
  lng: number,
  radiusKm: number,
  limit = 50
): Promise<NearbyResult<T>> => {
  try {
    const res = await api.get("/shop/findNearByShops", { params: { lat, lng, radius: radiusKm, limit } });
    return { shops: Array.isArray(res.data?.shops) ? res.data.shops : [], radiusKm };
  } catch (err: any) {
    // 404 just means "nothing in range"
    if (err?.response?.status === 404) return { shops: [], radiusKm };
    throw err;
  }
};

// Search by city, area or center name. Pass the user's position for "km from you".
export const searchShopsByPlace = async <T = any>(
  q: string,
  radiusKm: number,
  from?: { lat: number; lng: number } | null
) => {
  const res = await api.get("/shop/searchByPlace", {
    params: { q, radius: radiusKm, ...(from ? { lat: from.lat, lng: from.lng } : {}) },
  });
  return {
    shops: (Array.isArray(res.data?.shops) ? res.data.shops : []) as T[],
    place: (res.data?.place || null) as { name: string; lat: number; lng: number } | null,
  };
};
