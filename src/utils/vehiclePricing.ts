// Mirrors BookMyCutsApp/utils/vehiclePricing.js and carW/src/utils/vehiclePricing.ts — keep them in step.
//
// A shop lists the vehicle categories it washes and, inside each, optional
// sub-types with their own price (e.g. Bike → Royal Enfield, Car → SUV 7-seater).
// A service's price for a vehicle is its price for that type; unpriced types aren't offered.
// Services saved before this feature (no prices for the category) use Rate.

export const CATEGORIES = ["Car", "Bike", "Heavy Vehicle"] as const;
export type Category = (typeof CATEGORIES)[number];

export type SubType = { name: string; note?: string };
export type VehicleCategory = { category: Category; enabled: boolean; subTypes: SubType[] };
export type ServicePrice = { category: Category; subType: string; price: number };

export const CATEGORY_LABEL: Record<Category, string> = {
  Car: "Car",
  Bike: "Bike",
  "Heavy Vehicle": "Heavy vehicle",
};

// Quick-add suggestions on the owner page.
export const SUBTYPE_PRESETS: Record<Category, SubType[]> = {
  Car: [
    { name: "Hatchback", note: "4-seater" },
    { name: "Sedan", note: "5-seater" },
    { name: "SUV / MUV", note: "7-seater" },
  ],
  Bike: [
    { name: "Scooter", note: "" },
    { name: "Standard bike", note: "" },
    { name: "Royal Enfield / Premium", note: "350cc+" },
  ],
  "Heavy Vehicle": [
    { name: "Pickup / Mini truck", note: "" },
    { name: "Van / Mini bus", note: "" },
    { name: "Lorry / Bus", note: "" },
  ],
};

const clean = (v: unknown) => String(v ?? "").trim().replace(/\s+/g, " ");

export function defaultCategories(): VehicleCategory[] {
  return CATEGORIES.map((category) => ({ category, enabled: true, subTypes: [] }));
}

// Shops that never saved categories accept everything with no sub-types.
export function shopCategories(shop: any): VehicleCategory[] {
  const list: any[] = Array.isArray(shop?.vehicleCategories) ? shop.vehicleCategories : [];
  if (list.length === 0) return defaultCategories();
  return CATEGORIES.map((category) => {
    const found = list.find((c) => c?.category === category) || {};
    return {
      category,
      enabled: found.enabled !== false,
      subTypes: (Array.isArray(found.subTypes) ? found.subTypes : [])
        .map((s: any) => ({ name: clean(s?.name), note: clean(s?.note) }))
        .filter((s: SubType) => s.name),
    };
  });
}

export function priceFor(
  service: { Rate?: string | number; vehicleType?: string[]; prices?: ServicePrice[] },
  category: string,
  subType = ""
): number | null {
  const types = service.vehicleType && service.vehicleType.length > 0 ? service.vehicleType : [...CATEGORIES];
  if (!types.includes(category)) return null;
  const num = (v: unknown) => {
    const n = Number(v);
    return v !== "" && v !== null && v !== undefined && Number.isFinite(n) && n >= 0 ? n : null;
  };
  const prices = (Array.isArray(service.prices) ? service.prices : []).filter(
    (p) => p.category === category && num(p.price) !== null
  );
  // Services saved before per-vehicle pricing: one Rate for everything.
  if (prices.length === 0) return num(service.Rate);
  const sub = clean(subType).toLowerCase();
  const exact = prices.find((p) => clean(p.subType).toLowerCase() === sub);
  if (exact) return num(exact.price);
  // A whole-category price (set before the shop added types) still applies.
  const general = prices.find((p) => !clean(p.subType));
  if (general) return num(general.price);
  // The owner priced this category by type but not this type: not offered.
  return null;
}

export function subTypeLabel(s: SubType) {
  return s.note ? `${s.name} (${s.note})` : s.name;
}
