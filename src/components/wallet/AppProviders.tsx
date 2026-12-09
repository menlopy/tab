"use client";

import React, { useMemo } from "react";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { CoinbaseWalletAdapter } from "@solana/wallet-adapter-coinbase";
import { NetworkProvider, useNetwork } from "./NetworkContext";
import "@solana/wallet-adapter-react-ui/styles.css";

function SolanaWalletInner({ children }: { children: React.ReactNode }) {
  const { config } = useNetwork();

  // Phantom and other modern wallets auto-register via Wallet Standard.
  // Avoid instantiating legacy PhantomWalletAdapter, which conflicts with Wallet Standard.
  const wallets = useMemo(
    () => [new SolflareWalletAdapter(), new CoinbaseWalletAdapter()],
    []
  );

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
