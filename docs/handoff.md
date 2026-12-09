# TAB — Session Handoff Guide (Continue on Another Machine)

> If you are starting a fresh AI assistant session on another PC, say:
> **"Read `docs/handoff.md` and `docs/implementation-plan.md`, then let's continue from where we left off."**

---

## Current Project Status

**TAB** (*One purchase. Many wallets. Zero coordination.*) is built for the **Superteam x CoinGecko Long Tail Hackathon** (Consumer Apps track).

### Completed & Verified
- **Brand & Logo**:
  - Official palette implemented: Midnight Navy `#111827`, Electric Lime `#C7F36B`, Soft White `#F7F8F4`, Slate Grey `#87919D`.
  - Custom 3D transparent logo integrated at `public/brand/tab-logo.png`, used in `src/components/brand/TabLogo.tsx` (Navbar, Footer) and favicon (`src/app/layout.tsx`).
- **All 7 UI Screens / 6 Routes Built**:
  - `/` Landing Page (hero, product preview, how it works, live CoinGecko supported assets grid)
  - `/dashboard` Dashboard (active TABs, contributions, completed TABs, pending refunds, PDA lookup, RPC deduplication & graceful 429 handling)
  - `/my-tabs` Personal wallet ledger
  - `/tabs/new` Create TAB form + shareable URL & QR code
  - `/tabs/[id]` Public TAB detail + live countdown + contributor list + `SettlementPanel` (release funds / claim refund)
  - `/tabs/[id]/contribute` Token selector + `CoinGeckoIntelPanel` + Mainnet-only Jupiter Swap V2 flow + `ContributionSuccess`
- **Anchor Escrow Smart Contract (`programs/tab_escrow/`)**:
  - Complete Rust program with `create_tab`, `contribute_usdc`, `release_funds`, `refund_contribution`, PDA vault, checked math, no admin backdoor.
  - 16-case Anchor integration test suite in `tests/tab_escrow.ts` — **13/13 blocks passing** via `anchor test`.
  - **Deployed to Solana Devnet**: `De1wXF1gVDnJxQpsK1ZB1EeudWyMa5BVDbAoADEmmmPe` (verified end-to-end TAB creation and SPL Test USDC contribution).
  - Client TypeScript SDK in `src/lib/solana/` (`pda.ts`, `codec.ts`, `instructions.ts`, `client.ts`, `sendTx.ts`, `explorer.ts`) with RPC pre-simulation and `signTransaction` + `sendRawTransaction`.
- **CoinGecko Onchain DEX API (`src/lib/coingecko/`, `/api/coingecko/*`)**:
  - Verified live with a **CoinGecko Pro API key** (`COINGECKO_API_PLAN=pro`, `pro-api.coingecko.com`, `x-cg-pro-api-key`).
  - Zod validation, 45s TTL cache, liquidity tier analysis, low-liquidity warnings, mandatory CoinGecko attribution.
- **Jupiter Swap API V2 (`src/lib/jupiter/`, `/api/jupiter/*`)**:
  - Strictly Mainnet opt-in only (`NEXT_PUBLIC_ENABLE_MAINNET=false` by default).
  - Two-step swap-and-deposit with safe recovery retry if Step 2 fails.
- **Checks Passing**:
  - `npm run typecheck` — 0 errors
  - `npm run lint` — 0 errors, 0 warnings
  - `npm run test` — 5/5 files, 20/20 Vitest tests passing
  - `npm run build` — compiles cleanly with 0 warnings

---

## Setup on the New PC

```bash
git clone <your-private-repo-url>
cd tab
npm install
cp .env.example .env.local
```

Then edit `.env.local` (never commit this file — it is gitignored):
1. Set `COINGECKO_API_KEY=<your CoinGecko Pro key>` and `COINGECKO_API_PLAN=pro`.
2. **Recommended for demo**: Replace `NEXT_PUBLIC_DEVNET_RPC_URL` with a free dedicated Solana Devnet RPC URL (e.g., from [helius.dev](https://www.helius.dev/)) to avoid public Devnet `429 Too Many Requests` on `getProgramAccounts`.
3. Run `npm run dev` and open `http://localhost:3000`.

---

## Remaining Steps Before Hackathon Submission

1. **Feature Polish & Edge-Case Testing**:
   - Complete full release-funds and expired-TAB refund Devnet checks.
   - Continue any remaining UI/UX or feature refinements.
2. **Final Demo & Submission Prep**:
   - Write final demo walkthrough & record screenshots / demo video once development is complete.
   - Add screenshots to `README.md` and switch the repository to public when ready to submit.
