# TAB — System Architecture

## 1. Architectural Principles

1. **On-Chain Source of Truth**: Every TAB's funding goal, total contributed USDC, deadline, contributor ledger, payout status, and refund eligibility lives exclusively on Solana inside Anchor PDA accounts.
2. **Server-Protected External APIs**: CoinGecko API keys and Jupiter API keys stay strictly on the Next.js server (`src/app/api/**`) and are never bundled into client JavaScript.
3. **Strict Network Isolation**: Devnet Demo Mode and Mainnet Mode are cleanly isolated via `src/lib/config/networks.ts`. Jupiter Swap API V2 is hard-blocked unless Mainnet opt-in is explicitly configured.
4. **Exact Integer Financial Accounting**: All token quantities use `u64` on-chain and `BigInt` off-chain (`src/lib/utils/amounts.ts`). Floating-point numbers are never used for token balances or deposits.

---

## 2. End-to-End Request & Transaction Flow

```
User Browser
  │
  ├── [Read] Solana RPC (getAccountInfo / getProgramAccounts)
  │     └── Decodes Anchor Tab & Contribution accounts directly via src/lib/solana/codec.ts
  │
  ├── [Market Intel] GET /api/coingecko/token/[mint]
  │     └── Next.js Server -> CoinGecko Onchain DEX API
  │           • /onchain/networks/solana/tokens/{address}
  │           • /onchain/networks/solana/tokens/{address}/pools
  │           • Zod validation + 45s TTL cache + liquidity tier analysis
  │
  ├── [Mainnet Swap - Step 1] GET /api/jupiter/order -> Wallet Sign -> POST /api/jupiter/execute
  │     └── Next.js Server -> Jupiter Swap API V2
  │           • /swap/v2/order (returns quote + unmodified base64 VersionedTransaction)
  │           • /swap/v2/execute (broadcasts user-signed swap tx)
  │           • Client confirms swap & measures exact received USDC delta
  │
  └── [Escrow Write] Wallet Adapter -> Solana RPC -> tab_escrow Anchor Program
        • create_tab
        • contribute_usdc (direct USDC or Step 2 after Jupiter swap)
        • release_funds (permissionless once Funded -> strictly to tab.recipient)
        • refund_contribution (post-deadline & unfunded -> strictly to contributor)
```

---

## 3. Anchor Program Account Layout

### `Tab` Account
- **PDA Seeds**: `["tab", creator_pubkey, tab_id_bytes]`
- **Discriminator**: `sha256("account:Tab")[0..8]`
- **Fields**:
  - `tab_id: String` (max 32 bytes)
  - `creator: Pubkey`
  - `recipient: Pubkey`
  - `title: String` (max 64 bytes)
  - `description: String` (max 256 bytes)
  - `target_amount: u64`
  - `total_contributed: u64`
  - `deadline: i64`
  - `usdc_mint: Pubkey`
  - `status: TabStatus` (`0 = Open`, `1 = Funded`, `2 = Released`)
  - `created_at: i64`
  - `bump: u8`
  - `vault_bump: u8`

### `Vault` Token Account
- **PDA Seeds**: `["vault", tab_pda]`
- **SPL Token Authority**: `tab_pda` (PDA signer; no external keypair has withdrawal authority)
- **SPL Token Mint**: `tab.usdc_mint`

### `Contribution` Account
- **PDA Seeds**: `["contribution", tab_pda, contributor_pubkey]`
- **Discriminator**: `sha256("account:Contribution")[0..8]`
- **Fields**:
  - `tab: Pubkey`
  - `contributor: Pubkey`
  - `amount: u64` (aggregated across repeat deposits via `checked_add`)
  - `refunded: bool`
  - `bump: u8`

---

## 4. Application Routes

| Route | Screen | Purpose |
|---|---|---|
| `/` | 01 — Landing Page | Brand intro, how it works, live CoinGecko supported assets |
| `/dashboard` | 02 — Dashboard | Active TABs, contributions, completed TABs, pending refunds, PDA lookup |
| `/tabs/new` | 03 — Create TAB | On-chain TAB creation form + post-creation QR/link confirmation |
| `/tabs/[id]` | 04 & 07 — TAB Detail & Settlement | Public shareable TAB page, funding bar, countdown, contributors, release/refund |
| `/tabs/[id]/contribute` | 05 & 06 — Contribute & Success | Token selector, CoinGecko intelligence, Jupiter V2 two-step swap/deposit, receipt |
| `/my-tabs` | Personal Ledger | Filtered view of created/receiving TABs, contributions, and refundable items |
