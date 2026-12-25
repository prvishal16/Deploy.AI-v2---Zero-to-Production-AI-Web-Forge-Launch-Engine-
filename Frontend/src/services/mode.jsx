/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { apiServices } from "./apiAdapter.js";
import { localServices } from "./localAdapter.js";

const configuredBase = (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL
  ? String(import.meta.env.VITE_API_URL)
  : "").trim();
export const IS_LOCAL_ONLY = configuredBase.length === 0;
export const healthUrl = configuredBase.replace(/\/+$/, "") + "/health";

const ModeContext = createContext(null);

export function useMode() {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error("useMode must be used inside <ModeProvider>");
  return ctx;
}

export function useServices() {
  return useMode().services;
}

export function ModeProvider({ children }) {
  const [mode, setMode] = useState("browser");
  const [checking, setChecking] = useState(!IS_LOCAL_ONLY);
  const mountedRef = useRef(true);

  const probe = useCallback(async () => {
    if (IS_LOCAL_ONLY) return false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const res = await fetch(healthUrl, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) return false;
      const data = await res.json().catch(() => null);
      if (data && data.ok === true) {
        if (mountedRef.current) setMode("live");
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (IS_LOCAL_ONLY) {
      setChecking(false);
      return () => {
        mountedRef.current = false;
      };
    }
    let active = true;
    probe().finally(() => {
      if (active && mountedRef.current) setChecking(false);
    });
    return () => {
      active = false;
      mountedRef.current = false;
    };
  }, [probe]);

  const continueInBrowser = useCallback(() => {
    setMode("browser");
    setChecking(false);
  }, []);

  const reconnect = useCallback(async () => {
    const ok = await probe();
    if (ok) window.location.reload();
    return ok;
  }, [probe]);

  const services = useMemo(() => (mode === "live" ? apiServices : localServices), [mode]);
  const live = mode === "live";

  const value = useMemo(
    () => ({
      mode,
      status: live ? "live" : "local",
      message: "",
      ready: true,
      checking,
      services,
      retry: probe,
      continueInBrowser,
      reconnect,
      isLocalOnly: IS_LOCAL_ONLY,
    }),
    [mode, live, checking, services, probe, continueInBrowser, reconnect],
  );

  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>;
}
