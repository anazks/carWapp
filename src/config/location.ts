import { requireOptionalNativeModule } from "expo";

// Device location for "near you". expo-location is a native module: on a
// build made before it was added, loading it throws, so it is loaded lazily
// and the app falls back to searching by city.

export type Coords = { lat: number; lng: number };

export type LocationResult =
  | { ok: true; coords: Coords; city?: string }
  | { ok: false; reason: "unsupported" | "denied" | "off" | "error"; message: string };

let cached: typeof import("expo-location") | null | undefined;

function loadModule(): typeof import("expo-location") | null {
  if (cached !== undefined) return cached;
  // Check for the native side first: loading expo-location on a build
  // without it logs "Cannot find native module 'ExpoLocation'".
  if (!requireOptionalNativeModule("ExpoLocation")) {
    cached = null;
    return cached;
  }
  try {
    cached = require("expo-location");
  } catch {
    cached = null;
  }
  return cached ?? null;
}

export async function getCurrentLocation(): Promise<LocationResult> {
  const Location = loadModule();
  if (!Location) {
    return {
      ok: false,
      reason: "unsupported",
      message: "Update the app to find centers near you. You can search by city meanwhile.",
    };
  }
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") {
      return { ok: false, reason: "denied", message: "Location permission is off. Allow it, or search by city." };
    }
    const enabled = await Location.hasServicesEnabledAsync().catch(() => true);
    if (!enabled) {
      return { ok: false, reason: "off", message: "Turn on location (GPS) to find centers near you." };
    }

    // A recent fix is instant; otherwise ask for a fresh one (balanced accuracy is enough).
    const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 }).catch(() => null);
    const pos =
      last ||
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };

    // Best-effort city name for the header; ignore failures.
    let city: string | undefined;
    try {
      const [place] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng });
      city = place?.city || place?.subregion || place?.district || place?.region || undefined;
    } catch {
      /* no city name */
    }
    return { ok: true, coords, city };
  } catch (err: any) {
    return { ok: false, reason: "error", message: err?.message || "Couldn't get your location." };
  }
}
