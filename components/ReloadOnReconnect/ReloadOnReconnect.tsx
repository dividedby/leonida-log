"use client";

import { useEffect } from "react";
import { reloadWhenBackOnline } from "@/lib/offline/store";

/**
 * Renders nothing. Reloads a saved page once when the connection returns
 * (ADR 0013). Only the root layout mounts it, so the /components preview
 * banners add no listener.
 */
export function ReloadOnReconnect() {
  useEffect(() => reloadWhenBackOnline(), []);
  return null;
}
