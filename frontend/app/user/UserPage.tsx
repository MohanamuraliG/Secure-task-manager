'use client';

import React, { useState } from "react";
import Link from "next/link";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { Checklist, Logout, Refresh } from "@mui/icons-material";
import ProtectedRoute, { useCurrentUser } from "@/components/ProtectedRoute";
import { logout } from "@/services/auth.service";

function UserDetailsContent() {
  const { user, refreshUser } = useCurrentUser();
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initials = (user.full_name || user.email || "U")
    .trim()
    .charAt(0)
    .toUpperCase();

  const handleRefresh = async () => {
    setRefreshing(true);
    setError(null);
    try {
      await refreshUser();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to refresh profile");
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = () => {
    logout();
    window.location.replace("/login");
  };

  return (
    <Container maxWidth="sm" sx={{ py: 5 }}>
      <Paper elevation={3} sx={{ p: 4, borderRadius: 3 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        <Stack
          direction="row"
          spacing={2.5}
          sx={{ alignItems: "center", mb: 3 }}
        >
          <Avatar
            sx={{
              width: 60,
              height: 60,
              bgcolor: "primary.main",
              fontSize: 24,
              fontWeight: "bold",
            }}
          >
            {initials}
          </Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="h5" sx={{ fontWeight: "bold" }}>
              {user.full_name || "User Profile"}
            </Typography>
            <Typography color="text.secondary" noWrap>
              {user.email}
            </Typography>
          </Box>
          <Chip
            label={user.is_active ? "Active" : "Inactive"}
            color={user.is_active ? "success" : "default"}
            size="small"
          />
        </Stack>

        <Divider sx={{ mb: 3 }} />

        <Stack spacing={2}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              User ID
            </Typography>
            <Typography sx={{ fontFamily: "monospace", wordBreak: "break-all" }}>
              {user.id}
            </Typography>
          </Box>

          <Box>
            <Typography variant="caption" color="text.secondary">
              Full Name
            </Typography>
            <Typography>{user.full_name || "Not provided"}</Typography>
          </Box>

          <Box>
            <Typography variant="caption" color="text.secondary">
              Email Address
            </Typography>
            <Typography>{user.email}</Typography>
          </Box>

          {user.created_at && (
            <Box>
              <Typography variant="caption" color="text.secondary">
                Member Since
              </Typography>
              <Typography>
                {new Date(user.created_at).toLocaleDateString()}
              </Typography>
            </Box>
          )}
        </Stack>

        <Divider sx={{ my: 3 }} />

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
          <Button
            component={Link}
            href="/tasks"
            variant="contained"
            startIcon={<Checklist />}
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            Task Tracking
          </Button>
          <Button
            onClick={handleRefresh}
            variant="outlined"
            disabled={refreshing}
            startIcon={<Refresh />}
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </Button>
          <Button
            onClick={handleLogout}
            variant="outlined"
            color="error"
            startIcon={<Logout />}
            sx={{ textTransform: "none", fontWeight: 600, ml: { sm: "auto" } }}
          >
            Logout
          </Button>
        </Stack>
      </Paper>
    </Container>
  );
}

export default function UserPage() {
  return (
    <ProtectedRoute>
      <UserDetailsContent />
    </ProtectedRoute>
  );
}
