import createClient from "openapi-fetch";
import type { paths } from "@/lib/api-types";
import { env } from "@/lib/env";

export const TOKEN_STORAGE_KEY = "access_token";

export const apiClient = createClient<paths>({
  baseUrl: env.apiUrl,
});

apiClient.use({
  async onRequest({ request }) {
    const token =
      typeof window !== "undefined" ? localStorage.getItem(TOKEN_STORAGE_KEY) : null;
    if (token) {
      request.headers.set("Authorization", `Bearer ${token}`);
    }
    return request;
  },
  async onResponse({ response }) {
    if (typeof window !== "undefined" && response.status === 401) {
      const publicPaths = ["/login", "/register"];
      if (!publicPaths.includes(window.location.pathname)) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.location.replace("/login");
      }
    }
    return response;
  },
});

export function extractApiErrorMessage(error: unknown, fallback: string): string {
  if (!error || typeof error !== "object") {
    return fallback;
  }

  const maybeDetail = (error as { detail?: unknown }).detail;
  if (typeof maybeDetail === "string" && maybeDetail.trim()) {
    return maybeDetail;
  }

  if (Array.isArray(maybeDetail) && maybeDetail.length > 0) {
    const first = maybeDetail[0] as { msg?: unknown };
    if (typeof first?.msg === "string" && first.msg.trim()) {
      return first.msg;
    }
  }

  return fallback;
}