# TAB — Security Architecture & Threat Model

> **Important Disclaimer**: TAB is a hackathon prototype built for the Superteam x CoinGecko Long Tail Hackathon. The Anchor smart contract (`programs/tab_escrow`) has **not** undergone a formal third-party security audit and must not be deployed to Solana Mainnet for production funds without an independent audit.

---

## 1. Smart Contract Security Invariants (`tab_escrow`)

### Custodial & Authority Model
- **Zero Admin Backdoor**: There is no upgradeable admin sweep, emergency withdrawal, or fee-skimming instruction. The program authority cannot move funds out of any TAB vault.
- **PDA-Owned Vaults**: Every TAB initializes an isolated SPL Token account at `["vault", tab]` whose sole token authority is the `Tab` PDA itself.
- **Immutable Payout Destination**: `tab.recipient` is fixed at creation. While `release_funds` is permissionlessly callable once `status == Funded`, Anchor constraints (`token::authority = tab.recipient`, `token::mint = tab.usdc_mint`) guarantee funds can only arrive in the predetermined recipient's USDC token account.

### Account & Input Constraints
- **PDA Seed & Bump Verification**: Every instruction validates canonical PDA derivation and stored bumps for `tab`, `vault`, and `contribution`.
- **Mint & Vault Binding**: `has_one = usdc_mint` and explicit `token::mint` / `token::authority` constraints reject wrong mints or mismatched vaults from other TABs.
- **Checks-Effects-Interactions**:
  - `release_funds` sets `tab.status = TabStatus::Released` *before* executing the SPL Token transfer CPI, preventing double release.
  - `refund_contribution` sets `contribution.refunded = true` *before* transferring the contributor's exact recorded balance, preventing double refunds.
- **Strict State Transitions**:
  - Contributions are rejected when `status != Open`, `clock.unix_timestamp >= deadline`, `amount == 0`, or `amount > target_amount - total_contributed`.
  - Releases are rejected unless `status == Funded` and `total_contributed >= target_amount`.
  - Refunds are rejected unless `clock.unix_timestamp >= deadline`, `status == Open` (`total_contributed < target_amount`), signer matches `contribution.contributor`, and `!contribution.refunded`.
- **Overflow / Underflow Protection**: Cargo release profile enables `overflow-checks = true`, and all financial additions/subtractions use `checked_add` / `checked_sub`.

---

## 2. Application & API Security Controls

### Credential Hygiene
- `COINGECKO_API_KEY`, `COINGECKO_API_PLAN`, and `JUPITER_API_KEY` are strictly server-only environment variables (`src/app/api/**`) and are never prefixed with `NEXT_PUBLIC_`.
- No private keys, keypairs, or seed phrases exist anywhere in the codebase. Every user transaction is signed explicitly via Solana Wallet Adapter.

### Jupiter Swap API V2 Safety
- **Mainnet-Only Gate**: `/api/jupiter/order` and `/api/jupiter/execute` return HTTP `403 MAINNET_DISABLED` unless `NEXT_PUBLIC_ENABLE_MAINNET=true` AND a valid `NEXT_PUBLIC_MAINNET_PROGRAM_ID` are set.
- **Unmodified Transaction Integrity**: The base64 transaction returned by `GET /swap/v2/order` is deserialized and signed as-is without mutating instructions before calling `POST /swap/v2/execute`.
- **Output Mint Pinning**: The server validates that `outputMint` equals the configured canonical Mainnet USDC mint.
- **Two-Step Failure Recovery**: Because swapping (Step 1) and escrow depositing (Step 2) are separate transactions, if Step 2 is rejected or fails due to RPC congestion, the user's swapped USDC remains safely in their own wallet and the UI offers a dedicated **Retry Escrow Deposit** button.

### CoinGecko Data Integrity
- All external CoinGecko JSON responses are validated with Zod (`src/lib/coingecko/types.ts`).
- Missing API credentials return an explicit `503 UNCONFIGURED` error rather than fabricating mock prices or liquidity numbers.
- CoinGecko DEX liquidity warnings explicitly state that market data does not constitute a security audit or guarantee token safety.

---

## 3. Known Limitations (MVP Scope)

1. **Standard SPL Token USDC**: The escrow program targets the standard SPL Token Program USDC mint (`TOKEN_PROGRAM_ID`). Token-2022 transfer-hook/fee mints are intentionally excluded from the MVP to avoid transfer-fee accounting mismatches.
2. **Account Rent Reclamation**: Closing `Tab`, `Vault`, and `Contribution` accounts after terminal states (`Released` or all contributions `Refunded`) is deferred to a post-audit v2 enhancement.
3. **Clock Drift**: Deadline enforcement relies on Solana's on-chain `Clock` sysvar (`unix_timestamp`), which may differ from client device clocks by a few seconds.
