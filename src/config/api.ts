import axios from "axios";
import Constants from "expo-constants";

const rawBaseUrl = (
  process.env.EXPO_PUBLIC_API_BASE_URL || "https://bookmyw.onrender.com/api/"
).trim();

// On a phone, "localhost" is the phone itself. In development the app is
// loaded from Metro on your PC, so swap localhost for the PC's address that
// Metro is served from (e.g. 10.70.241.90). That way .env can say
// http://localhost:3002/api/ and keep working when the PC's IP changes.
function devHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoClient?.hostUri ||
    (Constants as any).manifest?.debuggerHost ||
    "";
  const host = String(hostUri).split(":")[0];
  return host && host !== "localhost" && host !== "127.0.0.1" ? host : null;
}

function resolveBaseUrl(url: string): string {
  if (!__DEV__) return url;
  const match = url.match(/^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/i);
  if (!match) return url;
  const host = devHost();
  return host ? url.replace(match[0], `${match[1]}${host}`) : url;
}

export const API_BASE_URL = resolveBaseUrl(rawBaseUrl).replace(/\/+$/, "");

if (__DEV__) console.log("[api] Using backend:", API_BASE_URL);

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
});
