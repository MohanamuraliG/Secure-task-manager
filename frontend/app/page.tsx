'use client';

import { useEffect } from "react";
import { getAccessToken } from "@/services/auth.service";

export default function Home() {
  useEffect(() => {
    window.location.replace(getAccessToken() ? "/tasks" : "/login");
  }, []);

  return null;
}
