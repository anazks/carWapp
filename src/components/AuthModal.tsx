import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import { AuthUser, userGoogleSignIn, userLogin, userRegister } from "../api/auth";
import { getGoogleIdToken } from "../config/google";
import { colors, radius, shadow } from "../theme";

export default function AuthModal({
  visible,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: AuthUser) => void;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [mobileNo, setMobileNo] = useState("");
  const [city, setCity] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async () => {
    setError("");
    setNotice("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    if (mode === "register") {
      if (!firstName.trim() || !lastName.trim() || !mobileNo.trim()) {
        setError("Please fill in your name and mobile number.");
        return;
      }
      if (!/^\d{10}$/.test(mobileNo.trim())) {
        setError("Please enter a valid 10-digit mobile number.");
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
    }

    try {
      setLoading(true);
      if (mode === "login") {
        const res = await userLogin(email, password);
        if (!res?.success || !res?.token) {
          setError(res?.message || "Invalid email or password.");
          return;
        }
        onSuccess(res.token, { ...(res.user || {}), email: email.trim() });
        onClose();
      } else {
        const regRes = await userRegister({
          firstName,
          lastName,
          mobileNo,
          city,
          email,
          password,
        });
        if (!regRes?.success) {
          setError(regRes?.message || "Registration failed.");
          return;
        }
        setNotice("Account created! Signing you in…");
        const loginRes = await userLogin(email, password);
        if (loginRes?.success && loginRes?.token) {
          onSuccess(loginRes.token, { ...(loginRes.user || {}), email: email.trim() });
          onClose();
        } else {
          setMode("login");
        }
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setNotice("");
    setGoogleLoading(true);
    try {
      const result = await getGoogleIdToken();
      if (!result.ok) {
        if (!result.cancelled) setError(result.message);
        return;
      }
      const res = await userGoogleSignIn(result.idToken);
      if (!res?.success || !res?.token) {
        setError(res?.message || "Google sign-in failed. Please try again.");
        return;
      }
      onSuccess(res.token, res.user || {});
      onClose();
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Google sign-in failed. Please try again."
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const busy = loading || googleLoading;

  const switchMode = (m: "login" | "register") => {
    setError("");
    setNotice("");
    setMode(m);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.overlay}
      >
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {mode === "login" ? "Welcome back" : "Create your account"}
              </Text>
              <Text style={styles.subtitle}>
                {mode === "login"
                  ? "Sign in to book and manage your washes."
                  : "It takes less than a minute."}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={20} color={colors.muted} />
            </TouchableOpacity>
          </View>

          <View style={styles.tabs}>
            {(["login", "register"] as const).map((m) => (
              <TouchableOpacity
                key={m}
                activeOpacity={0.85}
                onPress={() => switchMode(m)}
                style={[styles.tab, mode === m && styles.tabActive]}
              >
                <Text style={[styles.tabText, mode === m && styles.tabTextActive]}>
                  {m === "login" ? "Sign in" : "Register"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleGoogle}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              style={[styles.googleBtn, busy && { opacity: 0.6 }]}
            >
              {googleLoading ? (
                <ActivityIndicator color={colors.ink} />
              ) : (
                <>
                  <GoogleLogo />
                  <Text style={styles.googleText}>Continue with Google</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>
                or {mode === "login" ? "sign in" : "register"} with email
              </Text>
              <View style={styles.dividerLine} />
            </View>

            {mode === "register" && (
              <>
                <View style={styles.row}>
                  <Field
                    style={{ flex: 1 }}
                    label="First name"
                    icon="person-outline"
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder="Ravi"
                    autoCapitalize="words"
                  />
                  <Field
                    style={{ flex: 1 }}
                    label="Last name"
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder="Kumar"
                    autoCapitalize="words"
                  />
                </View>
                <View style={styles.row}>
                  <Field
                    style={{ flex: 1.3 }}
                    label="Mobile"
                    icon="call-outline"
                    value={mobileNo}
                    onChangeText={(t) => setMobileNo(t.replace(/[^0-9]/g, "").slice(0, 10))}
                    placeholder="10-digit number"
                    keyboardType="phone-pad"
                  />
                  <Field
                    style={{ flex: 1 }}
                    label="City"
                    value={city}
                    onChangeText={setCity}
                    placeholder="Optional"
                    autoCapitalize="words"
                  />
                </View>
              </>
            )}

            <Field
              label="Email"
              icon="mail-outline"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
            <Field
              label="Password"
              icon="lock-closed-outline"
              value={password}
              onChangeText={setPassword}
              placeholder={mode === "register" ? "At least 6 characters" : "Your password"}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              right={
                <TouchableOpacity
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={10}
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={19}
                    color={colors.muted}
                  />
                </TouchableOpacity>
              }
            />

            {!!error && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
            {!!notice && (
              <View style={styles.noticeBox}>
                <Ionicons name="checkmark-circle" size={16} color={colors.primaryDark} />
                <Text style={styles.noticeText}>{notice}</Text>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handleSubmit}
              disabled={busy}
              style={[styles.submitBtn, loading && { opacity: 0.7 }]}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.submitText}>
                  {mode === "login" ? "Sign in" : "Create account"}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => switchMode(mode === "login" ? "register" : "login")}
              style={styles.switchBtn}
            >
              <Text style={styles.switchText}>
                {mode === "login" ? "New to BookMyWash? " : "Already have an account? "}
                <Text style={styles.switchLink}>
                  {mode === "login" ? "Create an account" : "Sign in"}
                </Text>
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function GoogleLogo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

function Field({
  label,
  icon,
  right,
  style,
  ...input
}: TextInputProps & {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={style}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, focused && styles.inputWrapFocused]}>
        {icon && <Ionicons name={icon} size={17} color={focused ? colors.primary : colors.subtle} />}
        <TextInput
          {...input}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
          placeholderTextColor={colors.subtle}
        />
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "90%",
    paddingBottom: 28,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    marginTop: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 22,
    paddingTop: 14,
  },
  title: { fontSize: 22, fontWeight: "800", color: colors.ink, letterSpacing: -0.3 },
  subtitle: { marginTop: 4, fontSize: 13, color: colors.muted },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.divider,
    alignItems: "center",
    justifyContent: "center",
  },
  tabs: {
    flexDirection: "row",
    marginHorizontal: 22,
    marginTop: 18,
    padding: 4,
    borderRadius: radius.md + 2,
    backgroundColor: colors.divider,
  },
  tab: { flex: 1, height: 40, borderRadius: radius.md - 2, alignItems: "center", justifyContent: "center" },
  tabActive: { backgroundColor: colors.surface, ...shadow(1) },
  tabText: { fontSize: 14, fontWeight: "600", color: colors.muted },
  tabTextActive: { color: colors.ink, fontWeight: "800" },
  body: { paddingHorizontal: 22, paddingTop: 18, gap: 14 },
  row: { flexDirection: "row", gap: 10 },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 52,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  googleText: { fontSize: 15, fontWeight: "700", color: colors.ink },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 2 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontSize: 12, fontWeight: "600", color: colors.subtle },
  label: { fontSize: 12, fontWeight: "700", color: colors.text, marginBottom: 6 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 50,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceAlt,
  },
  inputWrapFocused: { borderColor: colors.primary, backgroundColor: colors.surface },
  input: { flex: 1, fontSize: 15, color: colors.ink, paddingVertical: 0 },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.dangerSoft,
    padding: 12,
    borderRadius: radius.md,
  },
  errorText: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.danger },
  noticeBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.primarySoft,
    padding: 12,
    borderRadius: radius.md,
  },
  noticeText: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.primaryDark },
  submitBtn: {
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitText: { fontSize: 16, fontWeight: "800", color: "#ffffff" },
  switchBtn: { alignItems: "center", paddingVertical: 6 },
  switchText: { fontSize: 13, color: colors.muted },
  switchLink: { fontWeight: "800", color: colors.primary },
});
