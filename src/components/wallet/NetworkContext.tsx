"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  getNetworkConfig,
  isMainnetOptInEnabled,
  NetworkConfig,
  SolanaNetworkMode,
} from "@/lib/config/networks";

interface NetworkContextValue {
  mode: SolanaNetworkMode;
  config: NetworkConfig;
  mainnetAvailable: boolean;
  setMode: (mode: SolanaNetworkMode) => void;
}

const NetworkContext = createContext<NetworkContextValue | null>(null);
const STORAGE_KEY = "tab_network_mode";

export function NetworkProvider({ children }: { children: React.ReactNode }) {
  const mainnetAvailable = isMainnetOptInEnabled();
  const [mode, setModeState] = useState<SolanaNetworkMode>("devnet");

  useEffect(() => {
    if (!mainnetAvailable) {
      setModeState("devnet");
      return;
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "mainnet-beta" && mainnetAvailable) {
        setModeState("mainnet-beta");
      }
    } catch {
      // Ignore storage access errors
    }
  }, [mainnetAvailable]);

  const setMode = useCallback(
    (next: SolanaNetworkMode) => {
      if (next === "mainnet-beta" && !mainnetAvailable) {
        setModeState("devnet");
        return;
      }
      setModeState(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
    },
    [mainnetAvailable]
  );

  const config = useMemo(() => getNetworkConfig(mode), [mode]);

  const value = useMemo(
    () => ({ mode, config, mainnetAvailable, setMode }),
    [mode, config, mainnetAvailable, setMode]
  );

  return (
    <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>
  );
}

export function useNetwork(): NetworkContextValue {
  const ctx = useContext(NetworkContext);
  if (!ctx) {
    throw new Error("useNetwork must be used inside NetworkProvider");
  }
  return ctx;
}
