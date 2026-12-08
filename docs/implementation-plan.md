# TAB — Implementation Plan

> **One purchase. Many wallets. Zero coordination.**
> Solana-powered social group checkout for the Superteam x CoinGecko Long Tail Hackathon.

---

## 1. Architecture Overview

TAB uses a clean, on-chain-first architecture where the Solana blockchain is the single source of truth for escrow state, contributor accounting, funding goals, deadlines, payouts, and refunds. Off-chain server routes are stateless proxies/aggregators for CoinGecko market intelligence and Jupiter Swap API V2 quotes/execution so API keys are never exposed to the browser.

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Browser (Next.js App)                         │
│  • App Router UI (Tailwind CSS, Geist/Inter, Lucide, QRCode)         │
│  • Solana Wallet Adapter (Phantom, Solflare, Backpack, etc.)         │
│  • Network Context (Devnet default; Mainnet explicit opt-in)         │
│  • Direct RPC reads & wallet-signed transactions                     │
└───────────────┬──────────────────────────────────────┬───────────────┘
                │                                      │
                ▼                                      ▼
┌───────────────────────────────┐      ┌───────────────────────────────┐
│   Next.js Server API Routes   │      │       Solana Blockchain       │
│  • /api/coingecko/token/[mint]│      │  • Anchor Escrow Program      │
│  • /api/coingecko/tokens      │      │    - Tab PDA                  │
│  • /api/jupiter/order         │      │    - Contribution PDA         │
│  • /api/jupiter/execute       │      │    - Vault ATA / Token PDA    │
│  (TTL cache, validation,      │      │  • SPL Token Program (USDC)   │
│   server-only API secrets)    │      └───────────────────────────────┘
└───────────────┬───────────────┘
                │
     ┌──────────┴──────────┐
     ▼                     ▼
┌──────────────┐   ┌──────────────────┐
│  CoinGecko   │   │ Jupiter Swap V2  │
│ Onchain API  │   │  (Mainnet only)  │
└──────────────┘   └──────────────────┘
```

---

## 2. Directory Structure

```text
tab/
├── docs/
│   ├── implementation-plan.md     # This plan
│   ├── architecture.md            # System & data flow architecture
│   ├── security.md                # Threat model, audit disclaimers, invariants
│   └── demo-script.md             # <= 3-minute hackathon demo script
├── programs/
│   └── tab_escrow/
│       ├── Cargo.toml
│       └── src/
│           ├── lib.rs             # Anchor program entrypoint
│           ├── state.rs           # Tab & Contribution accounts + status enum
│           ├── errors.rs          # Custom Anchor error codes
│           └── instructions/
│               ├── mod.rs
│               ├── create_tab.rs
│               ├── contribute_usdc.rs
│               ├── release_funds.rs
│               └── refund_contribution.rs
├── tests/
│   └── tab_escrow.ts              # Anchor program integration tests (16+ cases)
├── Anchor.toml
├── Cargo.toml
├── src/
│   ├── app/
│   │   ├── layout.tsx             # Root layout, fonts, providers, nav, footer
│   │   ├── globals.css            # Brand palette tokens & utility classes
│   │   ├── page.tsx               # 01 — Landing Page
│   │   ├── dashboard/page.tsx     # 02 — Dashboard
│   │   ├── my-tabs/page.tsx       # User's created TABs & contributions
│   │   ├── tabs/
│   │   │   ├── new/page.tsx       # 03 — Create TAB
│   │   │   └── [id]/
│   │   │       ├── page.tsx       # 04 & 07 — TAB Detail + Settlement/Refund
│   │   │       └── contribute/
│   │   │           └── page.tsx   # 05 & 06 — Contribute + Payment Success
│   │   └── api/
│   │       ├── coingecko/
│   │       │   ├── tokens/route.ts
│   │       │   └── token/[mint]/route.ts
│   │       └── jupiter/
│   │           ├── order/route.ts
│   │           └── execute/route.ts
│   ├── components/
│   │   ├── brand/                 # TabLogo (`tab.`), CoinGeckoAttribution
│   │   ├── layout/                # Navbar, Footer, NetworkBanner, NetworkSwitch
│   │   ├── wallet/                # WalletProviders, WalletButton
│   │   ├── tabs/                  # TabCard, ProgressBar, Countdown, QrShareModal,
│   │   │                          # ContributorList, SettlementPanel, StatusBadge
│   │   ├── contribute/            # TokenSelector, CoinGeckoIntelPanel,
│   │   │                          # JupiterQuoteCard, ContributionSuccess
│   │   └── ui/                    # Button, Card, Input, Skeleton, EmptyState, Alert
│   ├── lib/
│   │   ├── config/
│   │   │   ├── networks.ts        # Devnet & Mainnet isolated config
│   │   │   └── tokens.ts          # Canonical Mainnet mints & Devnet test mints
│   │   ├── solana/
│   │   │   ├── idl.ts             # Anchor IDL JSON + TypeScript definitions
│   │   │   ├── pda.ts             # Deterministic PDA derivation (Tab, Vault, Contribution)
│   │   │   ├── instructions.ts    # Instruction builders (borsh + discriminators)
│   │   │   ├── client.ts          # On-chain account fetching, decoding & balance queries
│   │   │   └── explorer.ts        # Solana Explorer URL helpers
│   │   ├── coingecko/
│   │   │   ├── types.ts           # Validated API schemas & normalized types
│   │   │   ├── normalize.ts       # Response normalization & liquidity assessment
│   │   │   └── service.ts         # Server-side fetch, TTL cache, rate-limit handling
│   │   ├── jupiter/
│   │   │   ├── types.ts           # Swap API V2 order & execute types
│   │   │   └── service.ts         # Server-side /swap/v2/order & /swap/v2/execute client
│   │   └── utils/
│   │       ├── amounts.ts         # Exact BigInt base-unit formatting & parsing
│   │       ├── validation.ts      # Input validation (Pubkey, amounts, deadlines, strings)
│   │       └── format.ts          # Address truncation, time formatting, USD formatting
│   └── __tests__/                 # Vitest unit & integration test suite
├── .env.example
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

---

## 3. Key Dependencies

- **Frontend Framework**: `next` (App Router), `react`, `react-dom`, `typescript`
- **Styling & Icons**: `tailwindcss`, `@tailwindcss/postcss`, `lucide-react`, `qrcode.react`
- **Solana Stack**: `@solana/web3.js`, `@solana/spl-token`, `@solana/wallet-adapter-base`, `@solana/wallet-adapter-react`, `@solana/wallet-adapter-react-ui`, `@solana/wallet-adapter-wallets`, `bs58`, `buffer`
- **Validation & Testing**: `zod`, `vitest`, `@testing-library/react`, `eslint`, `eslint-config-next`
- **Smart Contract**: `anchor-lang = "0.31.1"`, `anchor-spl = "0.31.1"`

---

## 4. Smart Contract Design (`tab_escrow`)

### Accounts & PDA Seeds

1. **`Tab`** — seeds: `["tab", creator.key().as_ref(), tab_id.as_bytes()]`
   - `tab_id: String` (max 32 bytes, URL-safe unique slug/UUID fragment)
   - `creator: Pubkey`
   - `recipient: Pubkey`
   - `title: String` (max 64 bytes)
   - `description: String` (max 256 bytes)
   - `target_amount: u64` (USDC base units, 6 decimals, `> 0`)
   - `total_contributed: u64`
   - `deadline: i64` (Unix seconds, `> clock.unix_timestamp`)
   - `usdc_mint: Pubkey`
   - `status: TabStatus` (`Open`, `Funded`, `Released`)
   - `created_at: i64`
   - `bump: u8`
   - `vault_bump: u8`

2. **`Vault` (Token Account)** — seeds: `["vault", tab.key().as_ref()]`
   - `token::mint = usdc_mint`
   - `token::authority = tab` (PDA-controlled; no admin override or arbitrary sweep)

3. **`Contribution`** — seeds: `["contribution", tab.key().as_ref(), contributor.key().as_ref()]`
   - `tab: Pubkey`
   - `contributor: Pubkey`
   - `amount: u64` (aggregated across multiple contributions from the same wallet via `checked_add`)
   - `refunded: bool`
   - `bump: u8`

### Instructions & Invariants

- **`create_tab`**: Validates non-empty `tab_id` (<= 32), non-empty `title` (<= 64), `description` (<= 256), `target_amount > 0`, `deadline > now`. Initializes `Tab` PDA and `Vault` token account PDA owned by `Tab`.
- **`contribute_usdc`**: Validates `status == Open`, `now < deadline`, `amount > 0`, `amount <= target_amount - total_contributed`, matching `usdc_mint` and `vault`. Transfers SPL USDC via CPI, safely adds to `contribution.amount` and `tab.total_contributed`. Transitions `status` to `Funded` immediately when `total_contributed == target_amount`.
- **`release_funds`**: Permissionlessly callable once `status == Funded` and `total_contributed >= target_amount`. Transfers full `vault.amount` to `recipient_token_account` (strictly constrained to `authority = tab.recipient` and `mint = tab.usdc_mint`). Sets `status = Released` to prevent double release.
- **`refund_contribution`**: Callable only when `now >= deadline`, `status == Open` (`total_contributed < target_amount`), `contribution.contributor == contributor.key()`, `!contribution.refunded`, and `contribution.amount > 0`. Marks `contribution.refunded = true` and transfers `contribution.amount` from `vault` to `contributor_token_account` signed by `Tab` PDA.

---

## 5. API Integrations

### CoinGecko Onchain DEX API (Server-Side Only)
- Supports both Pro (`https://pro-api.coingecko.com/api/v3`, `x-cg-pro-api-key`) and Demo (`https://api.coingecko.com/api/v3`, `x-cg-demo-api-key`) via `COINGECKO_API_KEY` + `COINGECKO_API_PLAN` (`pro` | `demo`).
- Endpoints:
  - `GET /onchain/networks/solana/tokens/{address}`
  - `GET /onchain/networks/solana/tokens/multi/{addresses}`
  - `GET /onchain/networks/solana/tokens/{address}/pools`
- Features: Zod response validation, in-memory TTL cache (30s–60s), HTTP 429 rate-limit handling with Retry-After propagation, explicit missing-key error state (no fabricated mock metrics), liquidity warning thresholds (never claiming a token is "safe"), and mandatory `Market data provided by CoinGecko` attribution linking to `https://www.coingecko.com/en/api`.

### Jupiter Swap API V2 (Mainnet Opt-In Only)
- Server routes `/api/jupiter/order` and `/api/jupiter/execute` proxy `GET https://api.jup.ag/swap/v2/order` and `POST https://api.jup.ag/swap/v2/execute` with optional `JUPITER_API_KEY` (`x-api-key`).
- Strictly disabled when Devnet mode is active or `NEXT_PUBLIC_ENABLE_MAINNET !== "true"`.
- Two-step swap-and-deposit flow:
  1. Fetch CoinGecko intelligence + Jupiter `/order` quote with `taker`.
  2. User explicitly confirms; wallet signs unmodified `/order` transaction.
  3. Submit signed transaction via `/execute`, wait for chain confirmation, inspect actual received USDC balance delta.
  4. Prompt wallet for step 2 (`contribute_usdc`) with exact USDC amount. If step 2 fails, clearly inform the user that USDC remains safely in their wallet and offer a one-click retry deposit button.

---

## 6. Network Configuration & Security

| Setting | Devnet (Default) | Mainnet (Explicit Opt-In) |
|---|---|---|
| Enabled by default | Yes | No (`NEXT_PUBLIC_ENABLE_MAINNET=true` + Program ID required) |
| Escrow USDC Mint | Configured Devnet Test USDC (`NEXT_PUBLIC_DEVNET_USDC_MINT`) | Canonical Mainnet USDC (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`) |
| Jupiter Swaps | Disabled (labeled Devnet direct test-USDC mode) | Enabled (Swap API V2) |
| CoinGecko Data | Live Solana Mainnet market intelligence (explicitly labeled as Mainnet reference data) | Live Solana Mainnet market intelligence |
| Real-funds warning | Test asset badge | Prominent real-funds confirmation banner |

Security invariants:
- No private keys or seed phrases anywhere in codebase.
- All secrets (`COINGECKO_API_KEY`, `JUPITER_API_KEY`) strictly server-side without `NEXT_PUBLIC_` prefix.
- All financial calculations in `BigInt` (6 decimals for USDC, token-specific decimals for input SPL tokens).
- Anchor checks: PDA derivation, signers, ownership, mint equality, vault authority, checked math, state machine guards.

---

## 7. Implementation Phases

1. **Phase 1 — Foundation & Brand UI**: Next.js App Router scaffold, Tailwind CSS v4 design tokens (`#111827`, `#C7F36B`, `#F7F8F4`, `#87919D`), `tab.` brand header/footer, reusable fintech UI primitives.
2. **Phase 2 — Anchor Escrow Program**: Complete Rust Anchor program (`programs/tab_escrow`), IDL, TypeScript PDA/instruction SDK, and comprehensive Anchor test suite (`tests/tab_escrow.ts`).
3. **Phase 3 — CoinGecko & Jupiter Services**: Server API routes, Zod validators, TTL cache, liquidity assessment engine, and Jupiter V2 `/order` + `/execute` proxy.
4. **Phase 4 — Wallet & End-to-End Application Screens**: Wallet Adapter provider, all 7 screens (`/`, `/dashboard`, `/my-tabs`, `/tabs/new`, `/tabs/[id]`, `/tabs/[id]/contribute`), real RPC state reading, QR sharing, and settlement/refund panels.
5. **Phase 5 — Verification & Submission Polish**: Vitest suite (amounts, validation, PDA derivation, instruction encoding, CoinGecko normalizer, Jupiter error handling), ESLint, TypeScript `tsc --noEmit`, `next build`, and submission docs (`README.md`, `.env.example`, `docs/architecture.md`, `docs/security.md`, `docs/demo-script.md`).
