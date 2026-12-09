"use client";

import React, { useMemo } from "react";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { NetworkProvider, useNetwork } from "./NetworkContext";
import "@solana/wallet-adapter-react-ui/styles.css";

function SolanaWalletInner({ children }: { children: React.ReactNode }) {
  const { config } = useNetwork();

  // Modern Solana wallets (Phantom, Solflare, Backpack, Coinbase, etc.)
  // auto-register via Wallet Standard without bundling heavy legacy adapters.
  const wallets = useMemo(() => [], []);

  return (
    <ConnectionProvider
      endpoint={config.rpcUrl}
      config={{ commitment: "confirmed" }}
    >
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <NetworkProvider>
      <SolanaWalletInner>{children}</SolanaWalletInner>
    </NetworkProvider>
  );
}
