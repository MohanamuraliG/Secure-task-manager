import {
  apiClient,
  extractApiErrorMessage,
  TOKEN_STORAGE_KEY,
} from "@/lib/api-client";
import type { components } from "@/lib/api-types";

export type UserResponse = components["schemas"]["UserResponse"];
export type TokenResponse = components["schemas"]["TokenResponse"];

export function getAccessToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export async function login(email: string, password: string): Promise<TokenResponse> {
  const { data, error } = await apiClient.POST("/api/v1/auth/login", {
    body: { email, password },
  });

  if (error || !data) {
    throw new Error(extractApiErrorMessage(error, "Invalid email or password"));
  }

  localStorage.setItem(TOKEN_STORAGE_KEY, data.access_token);
  return data;
}

export async function register(
  email: string,
  password: string,
  fullName?: string
): Promise<UserResponse> {
  const { data, error } = await apiClient.POST("/api/v1/auth/register", {
    body: {
      email,
      password,
      full_name: fullName?.trim() ? fullName.trim() : null,
    },
  });

  if (error || !data) {
    throw new Error(extractApiErrorMessage(error, "Registration failed"));
  }

  return data;
}

export async function getCurrentUser(): Promise<UserResponse> {
  const { data, error } = await apiClient.GET("/api/v1/auth/me");

  if (error || !data) {
    throw new Error(extractApiErrorMessage(error, "Failed to load user profile"));
  }

  return data;
}

export function logout(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}