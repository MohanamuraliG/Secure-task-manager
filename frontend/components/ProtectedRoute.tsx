'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Box, CircularProgress } from "@mui/material";
import AppNavbar from "@/components/AppNavbar";
import {
  getAccessToken,
  getCurrentUser,
  logout,
  type UserResponse,
} from "@/services/auth.service";

interface CurrentUserContextValue {
  user: UserResponse;
  refreshUser: () => Promise<void>;
}

const CurrentUserContext = createContext<CurrentUserContextValue | null>(null);

export function useCurrentUser(): CurrentUserContextValue {
  const ctx = useContext(CurrentUserContext);
  if (!ctx) {
    throw new Error("useCurrentUser must be used within ProtectedRoute");
  }
  return ctx;
}

export default function ProtectedRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<UserResponse | null>(null);
  const [checking, setChecking] = useState(true);

  const refreshUser = useCallback(async () => {
    const profile = await getCurrentUser();
    setUser(profile);
  }, []);

  useEffect(() => {
    let active = true;
    const token = getAccessToken();

    if (!token) {
      window.location.replace("/login");
      return;
    }

    getCurrentUser()
      .then((profile) => {
        if (active) {
          setUser(profile);
        }
      })
      .catch(() => {
        logout();
        if (active) {
          window.location.replace("/login");
        }
      })
      .finally(() => {
        if (active) {
          setChecking(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  if (checking || !user) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          bgcolor: "#f5f5f5",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <CurrentUserContext.Provider value={{ user, refreshUser }}>
      <Box sx={{ minHeight: "100vh", bgcolor: "#f5f5f5" }}>
        <AppNavbar user={user} />
        {children}
      </Box>
    </CurrentUserContext.Provider>
  );
}
