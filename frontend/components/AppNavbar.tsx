'use client';

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AppBar,
  Box,
  Button,
  Container,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import { Checklist, Logout, Person } from "@mui/icons-material";
import { logout, type UserResponse } from "@/services/auth.service";

interface AppNavbarProps {
  user?: UserResponse | null;
}

export default function AppNavbar({ user }: AppNavbarProps) {
  const pathname = usePathname();

  const handleLogout = () => {
    logout();
    window.location.replace("/login");
  };

  return (
    <AppBar position="sticky" color="inherit" elevation={1}>
      <Container maxWidth="lg">
        <Toolbar disableGutters sx={{ justifyContent: "space-between", gap: 2 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            <Checklist color="primary" />
            <Typography
              variant="h6"
              component={Link}
              href="/tasks"
              sx={{
                fontWeight: "bold",
                textDecoration: "none",
                color: "text.primary",
              }}
            >
              Task Manager
            </Typography>
          </Stack>

          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Button
              component={Link}
              href="/tasks"
              variant={pathname === "/tasks" ? "contained" : "text"}
              size="small"
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              Tracking
            </Button>

            <Button
              component={Link}
              href="/user"
              variant={pathname === "/user" ? "contained" : "text"}
              size="small"
              startIcon={<Person />}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              {user?.full_name || user?.email || "Profile"}
            </Button>

            <Box sx={{ pl: 0.5 }}>
              <Button
                onClick={handleLogout}
                variant="outlined"
                color="error"
                size="small"
                startIcon={<Logout />}
                sx={{ textTransform: "none", fontWeight: 600 }}
              >
                Logout
              </Button>
            </Box>
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  );
}
