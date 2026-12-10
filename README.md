# tab.

**One purchase. Many wallets. Zero coordination.**

- **Live Demo (Solana Devnet)**: [https://tab-wheat.vercel.app](https://tab-wheat.vercel.app)
- **Deployed Anchor Escrow Program (Devnet)**: [`De1wXF1gVDnJxQpsK1ZB1EeudWyMa5BVDbAoADEmmmPe`](https://explorer.solana.com/address/De1wXF1gVDnJxQpsK1ZB1EeudWyMa5BVDbAoADEmmmPe?cluster=devnet)

TAB is a Solana-powered social group checkout application built for the **Superteam x CoinGecko Long Tail Hackathon** (Consumer Apps track).

When a group buys something together — a villa rental, team dinner, concert tickets, or shared equipment — one person usually fronts the bill and spends days chasing reimbursements. TAB replaces that friction with a single shareable payment link backed by a non-custodial Solana escrow vault.

> **Market data provided by CoinGecko** — [https://www.coingecko.com/en/api](https://www.coingecko.com/en/api)

---

## How TAB Works

1. **Create a TAB**: Enter a purchase title, description, USDC funding target, recipient wallet (defaults to the creator), and deadline. TAB initializes an on-chain Anchor escrow account and dedicated USDC PDA vault, generating a shareable URL and QR code.
2. **Share the link**: Participants open `/tabs/<tab-pda>` from any browser — no signup or login required to inspect the TAB.
3. **Contribute from any wallet**: Friends connect Phantom, Solflare, or Coinbase Wallet and select a supported Solana token.
   - **CoinGecko Onchain DEX API** delivers live reference pricing, DEX pool depth, 24h trading volume, transaction activity, and low-liquidity warnings before any user approves a payment.
   - **Jupiter Swap API V2** (explicitly opt-in Mainnet mode) quotes and swaps supported SPL tokens into canonical USDC in Step 1, followed by an on-chain escrow deposit in Step 2.
   - **Direct USDC** contributions execute in a single on-chain escrow transaction (supported on both Devnet Demo Mode and Mainnet).
4. **Automatic settlement or trustless refund**:
   - When 100% of the target is funded, funds can be released permissionlessly straight to the predetermined `recipient` wallet.
   - If the deadline expires without reaching the goal, each contributor can independently reclaim 100% of their exact USDC deposit.

---

## Key Integrations

### Solana & Anchor Escrow (`programs/tab_escrow`)

The blockchain is the single source of truth for all TAB financial state. No centralized database stores balances or custody of funds.

- **Live Solana Devnet Program ID**: [`De1wXF1gVDnJxQpsK1ZB1EeudWyMa5BVDbAoADEmmmPe`](https://explorer.solana.com/address/De1wXF1gVDnJxQpsK1ZB1EeudWyMa5BVDbAoADEmmmPe?cluster=devnet)
- **`Tab` PDA** (`["tab", creator, tab_id]`): Stores creator, recipient, title, description, target amount (`u64`), total contributed (`u64`), deadline (`i64`), USDC mint, lifecycle status (`Open`, `Funded`, `Released`), creation timestamp, and PDA bumps.
- **`Vault` Token PDA** (`["vault", tab]`): SPL Token account owned by the `Tab` PDA. No admin withdrawal backdoor exists.
- **`Contribution` PDA** (`["contribution", tab, contributor]`): Safely aggregates multiple contributions from the same wallet and tracks refund status.
- **Instructions**: `create_tab`, `contribute_usdc`, `release_funds`, `refund_contribution`.
- **Solana Actions / Blinks (`public/actions.json`, `/api/actions/tabs/[id]`)**: Exposes standard Solana Actions v2 metadata (`GET`) and unsigned `contribute_usdc` transactions (`POST`) plus dynamic per-TAB OpenGraph cards (`/tabs/[id]/opengraph-image`).

### CoinGecko Onchain DEX API (`src/lib/coingecko/`)

CoinGecko powers TAB's long-tail token intelligence engine exclusively through server-side Next.js API routes (`/api/coingecko/token/[mint]`, `/api/coingecko/tokens`, `/api/coingecko/search`, `/api/coingecko/trending`) so credentials never leak to the client:

- Queries `GET /onchain/networks/solana/tokens/{address}`, `GET /onchain/networks/solana/tokens/multi/{addresses}`, `GET /onchain/networks/solana/tokens/{address}/pools`, `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` (24h sparklines), `GET /onchain/search/pools` (any long-tail Solana token or SPL mint lookup), and `GET /onchain/networks/solana/trending_pools` (live trending Solana long-tail tokens).
- Supports both Pro (`x-cg-pro-api-key` on `pro-api.coingecko.com`) and Demo (`x-cg-demo-api-key` on `api.coingecko.com`).
- Validates all payloads with Zod, caches responses with a 45–60s TTL + in-flight request deduplication, handles HTTP 429 rate limits cleanly, and surfaces explicit configuration errors when `COINGECKO_API_KEY` is missing (never silently fabricating mock market data).
- Evaluates liquidity tiers (`strong`, `moderate`, `low`, `insufficient`), computes live split-cost estimates and order-to-pool TVL depth ratios, and warns users about thin pools while clearly noting that DEX metrics do not prove token safety.

### Jupiter Swap API V2 (`src/lib/jupiter/`)

- Explicitly **Mainnet-only** (strictly disabled on Devnet so fake swaps are never simulated).
- Uses `GET https://api.jup.ag/swap/v2/order` and `POST https://api.jup.ag/swap/v2/execute` via server routes (`/api/jupiter/order`, `/api/jupiter/execute`).
- Implements the safe two-step swap-and-deposit flow:
  1. Wallet signs the unmodified `/order` transaction and executes through `/execute`.
  2. TAB confirms the swap, reads the exact received USDC balance delta, and prompts Step 2 (`contribute_usdc`). If Step 2 fails or is declined, the user's USDC stays safely in their wallet with a one-click **Retry Escrow Deposit** button.

---

## Architecture

See [docs/architecture.md](docs/architecture.md) for full system diagrams, account byte layouts, and route structure, and [docs/security.md](docs/security.md) for the security model and invariants.

```text
tab/
├── programs/tab_escrow/   # Anchor Rust escrow smart contract
├── tests/tab_escrow.ts    # 16-case Anchor integration test suite
├── src/
│   ├── app/               # Next.js App Router pages & server API routes
│   ├── components/        # Brand, wallet, TAB, and CoinGecko UI components
│   ├── lib/
│   │   ├── config/        # Isolated Devnet & Mainnet network/token config
│   │   ├── solana/        # PDA derivation, Anchor codec, tx builders, RPC client
│   │   ├── coingecko/     # Server-side CoinGecko Onchain DEX service & normalizer
│   │   ├── jupiter/       # Server-side Jupiter Swap API V2 client
│   │   └── utils/         # Exact BigInt accounting & validation
│   └── __tests__/         # Vitest unit test suite (22 tests)
└── docs/                  # Implementation plan, architecture, and security model
```

---

## Local Setup

### Prerequisites

- **Node.js** 20+ and **npm** 10+
- **Solana Wallet browser extension** (Phantom, Solflare, or Coinbase Wallet) set to Devnet
- *(Optional, for building/testing the Rust contract locally)* **Rust**, **Solana CLI**, and **Anchor CLI 0.31.1**

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

| Variable | Scope | Description |
|---|---|---|
| `COINGECKO_API_KEY` | Server-only | CoinGecko Analyst/Pro/Demo API key for live Solana token & pool intelligence |
| `COINGECKO_API_PLAN` | Server-only | `pro` (default) or `demo` |
| `JUPITER_API_KEY` | Server-only | Optional Jupiter Swap API V2 key for higher rate limits |
| `NEXT_PUBLIC_DEVNET_RPC_URL` | Client | Solana Devnet RPC endpoint |
| `NEXT_PUBLIC_DEVNET_PROGRAM_ID` | Client | Deployed Devnet `tab_escrow` Program ID |
| `NEXT_PUBLIC_DEVNET_USDC_MINT` | Client | Devnet Test USDC SPL mint (`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`) |
| `NEXT_PUBLIC_ENABLE_MAINNET` | Client | Must remain `false` by default; set to `true` only with explicit Mainnet deployment |
| `NEXT_PUBLIC_MAINNET_PROGRAM_ID` | Client | Deployed Mainnet Program ID (required alongside `NEXT_PUBLIC_ENABLE_MAINNET=true`) |
| `NEXT_PUBLIC_MAINNET_USDC_MINT` | Client | Canonical Mainnet USDC mint (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`) |

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Testing & Verification

### Frontend, SDK, CoinGecko, and Jupiter Unit Tests

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm run test        # Vitest (22 unit tests covering BigInt math, PDAs, codec, CoinGecko OHLCV/search, Jupiter)
npm run build       # Next.js production build
```

### Anchor Smart Contract Deployment & Tests (Devnet / Localnet)

With Rust, Solana CLI, and Anchor CLI 0.31.1 installed:

```bash
# Run all 16 Anchor escrow integration tests on localnet
anchor test

# Deploy to Solana Devnet
solana config set --url devnet
anchor build
anchor keys sync
anchor deploy --provider.cluster devnet
```

Copy the deployed Devnet Program ID into `NEXT_PUBLIC_DEVNET_PROGRAM_ID` in `.env.local` (current live Devnet deployment: `De1wXF1gVDnJxQpsK1ZB1EeudWyMa5BVDbAoADEmmmPe`).

### Devnet Testing Instructions

1. Switch your browser wallet (e.g., Phantom) to **Solana Devnet**.
2. Airdrop Devnet SOL (`solana airdrop 2`) and obtain Circle Devnet Test USDC (`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`) from the Circle Devnet Faucet.
3. Visit `/tabs/new`, create a TAB, copy the shareable `/tabs/<pda>` link or scan the QR code.
4. Open the link from a second browser/wallet, inspect live CoinGecko Solana market intelligence, contribute Devnet Test USDC, and verify transactions on Solana Explorer.
5. Reach 100% to trigger permissionless **Release funds**, or let a short-deadline TAB expire to test **Claim refund**.

---

## Mainnet Limitations & Prototype Disclaimer

- **Hackathon Prototype**: TAB is an unaudited hackathon prototype. Do **not** deploy to Solana Mainnet with real user funds without a comprehensive third-party smart contract security audit.
- **Mainnet Disabled by Default**: Mainnet mode and Jupiter Swap API V2 are intentionally disabled by default (`NEXT_PUBLIC_ENABLE_MAINNET=false`). Enabling Mainnet requires both `NEXT_PUBLIC_ENABLE_MAINNET=true` and an explicitly supplied `NEXT_PUBLIC_MAINNET_PROGRAM_ID`, and displays prominent real-funds warnings before any transaction.

---

## Screenshots & Demo

| Screen | Route | Highlights |
|---|---|---|
| Landing Page | `/` | Architectural hero, live CoinGecko DEX ticker, interactive receipt preview, asymmetric Bento escrow architecture |
| Dashboard | `/dashboard` | 4-column fintech KPI ledger, active TABs, pending refunds, direct PDA lookup |
| Create TAB | `/tabs/new` | One-click templates, Devnet `+3 min` refund test preset, shareable QR, social & Solana Blink links |
| TAB Detail & Settlement | `/tabs/[id]` | Live countdown, contributor ledger, release/refund panel, exportable PNG/text on-chain receipt |
| Contribute & Success | `/tabs/[id]/contribute` | Live CoinGecko trending long-tail tokens, custom SPL mint search, 24h OHLCV sparkline, pool-depth estimator, `÷2..÷5` smart split |
| Dynamic OG & Solana Blink | `/tabs/[id]/opengraph-image`, `/api/actions/tabs/[id]` | Live `1200x630` progress PNG card and Solana Actions v2 Blink endpoint |
