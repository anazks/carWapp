import axios from "axios";

const rawBaseUrl = (
  process.env.EXPO_PUBLIC_API_BASE_URL || "https://bookmyw.onrender.com/api/"
).trim();

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, "");

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
});
