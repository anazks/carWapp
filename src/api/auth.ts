import { api } from "../config/api";

export interface AuthUser {
  id?: string;
  _id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobileNo?: string;
  city?: string;
  role?: string;
}

export const userLogin = async (email: string, password: string) => {
  const res = await api.post("/auth/user/login/", {
    email: email.trim(),
    password,
  });
  return res.data; // { success, message, token, user }
};

export const userRegister = async (data: {
  firstName: string;
  lastName: string;
  mobileNo: string;
  city?: string;
  email: string;
  password: string;
}) => {
  const res = await api.post("/auth/user/register/", {
    ...data,
    firstName: data.firstName.trim(),
    lastName: data.lastName.trim(),
    mobileNo: data.mobileNo.trim(),
    city: (data.city || "").trim(),
    email: data.email.trim(),
    role: "user",
  });
  return res.data;
};

export const userGoogleSignIn = async (idToken: string) => {
  const res = await api.post("/auth/user/google-sigin", { idToken, role: "user" });
  return res.data; // { success, message, token, user }
};
