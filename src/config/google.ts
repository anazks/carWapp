import { TurboModuleRegistry } from "react-native";

// Google Sign-In for the mobile app.
//
// The backend (POST /auth/user/google-sigin) verifies the ID token against the
// *Web* OAuth client ID (Firebase project bookmywash-98b77), so we pass that
// same ID as `webClientId` here. The
// Android OAuth client (package + SHA-1) only has to exist in the same Google
// Cloud project; its ID is not used in code.
export const GOOGLE_WEB_CLIENT_ID = (
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  "170319887332-l5sljruk9i6f1c0jogr1sri2lm54t9n1.apps.googleusercontent.com"
).trim();

export const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();

let configured = false;

// Loaded lazily so the app still starts on a dev build compiled before the
// native module was added (the import throws there).
function loadModule() {
  // Check for the native module first: requiring the library on a build
  // without it throws "TurboModuleRegistry.getEnforcing(...): 'RNGoogleSignin'
  // could not be found".
  if (!TurboModuleRegistry.get("RNGoogleSignin")) return null;
  try {
    return require("@react-native-google-signin/google-signin") as typeof import("@react-native-google-signin/google-signin");
  } catch {
    return null;
  }
}

export type GoogleSignInResult =
  | { ok: true; idToken: string }
  | { ok: false; cancelled?: boolean; message: string };

export async function getGoogleIdToken(): Promise<GoogleSignInResult> {
  const mod = loadModule();
  if (!mod) {
    return {
      ok: false,
      message: "Google sign-in needs the latest app build. Please update the app and try again.",
    };
  }
  const { GoogleSignin, statusCodes, isErrorWithCode } = mod as any;

  try {
    if (!configured) {
      GoogleSignin.configure({
        webClientId: GOOGLE_WEB_CLIENT_ID,
        ...(GOOGLE_IOS_CLIENT_ID ? { iosClientId: GOOGLE_IOS_CLIENT_ID } : {}),
        scopes: ["profile", "email"],
      });
      configured = true;
    }

    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Always show the account picker so users can switch accounts.
    await GoogleSignin.signOut().catch(() => null);

    const res = await GoogleSignin.signIn();
    if (res?.type === "cancelled") {
      return { ok: false, cancelled: true, message: "Sign-in cancelled." };
    }
    const idToken = res?.data?.idToken;
    if (!idToken) {
      return { ok: false, message: "Google didn't return an ID token. Please try again." };
    }
    return { ok: true, idToken };
  } catch (err: any) {
    const code = isErrorWithCode?.(err) ? err.code : err?.code;
    if (code === statusCodes.SIGN_IN_CANCELLED) {
      return { ok: false, cancelled: true, message: "Sign-in cancelled." };
    }
    if (code === statusCodes.IN_PROGRESS) {
      return { ok: false, message: "Sign-in is already in progress." };
    }
    if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      return { ok: false, message: "Google Play Services is not available or needs an update." };
    }
    // DEVELOPER_ERROR (code 10) almost always means the Android OAuth client's
    // package name / SHA-1 doesn't match this build.
    if (String(code) === "10" || /DEVELOPER_ERROR/i.test(String(err?.message))) {
      return {
        ok: false,
        message:
          "Google sign-in is not configured for this build (DEVELOPER_ERROR). Check the Android OAuth client's package name and SHA-1.",
      };
    }
    return { ok: false, message: err?.message || "Google sign-in failed. Please try again." };
  }
}

export async function googleSignOut() {
  const mod = loadModule();
  try {
    await mod?.GoogleSignin.signOut();
  } catch {
    // ignore
  }
}
