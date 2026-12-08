# TAB — 3-Minute Hackathon Demo Script

**Target Duration**: 2 minutes 45 seconds (under 3:00 hard cap)
**Mode**: Solana Devnet Demo Mode (`COINGECKO_API_KEY` configured in `.env.local`, two browser wallets funded with Devnet SOL + Devnet Test USDC)

---

## 0:00 – 0:25 | The Problem & Landing Page (`/`)

- **Screen**: Open `http://localhost:3000`.
- **Talk track**:
  > "Whenever friends split a group purchase — a villa, concert tickets, or a team dinner — one person fronts the entire cost and spends weeks chasing reimbursements. **TAB** fixes this on Solana: *One purchase. Many wallets. Zero coordination.*"
- **Action**: Scroll briefly past the hero preview and show the **Supported Payment Assets** grid populated with live CoinGecko Solana prices & liquidity, pointing out the **Market data provided by CoinGecko** attribution.

---

## 0:25 – 0:55 | Creating a TAB & Generating a Shareable Link (`/tabs/new`)

- **Screen**: Click **Create a TAB** with Wallet A (Creator) connected.
- **Action**:
  1. Enter Title: `"Superteam Lisbon Dinner"`, Description: `"Shared group checkout for 4 builders"`, Target: `20` USDC (Test), Recipient: Wallet A (default), Deadline: `+24 hours`.
  2. Click **Create TAB on Devnet** and approve in Phantom/Solflare.
  3. Wait for confirmation — show the live Solana Explorer tx link, shareable `/tabs/<pda>` URL, and scannable **QR code**.
- **Talk track**:
  > "In one signature, our Anchor escrow program creates an isolated PDA vault owned strictly by the contract — no admin wallet can touch these funds."

---

## 0:55 – 1:45 | Second Wallet Joins & CoinGecko Market Intelligence (`/tabs/[id]` -> `/contribute`)

- **Screen**: Copy the TAB URL and open it in a second browser window (Wallet B — initially disconnected).
- **Talk track**:
  > "Notice friends don't need an account or even a connected wallet just to inspect the TAB, verify the escrow vault address, and see live progress."
- **Action**:
  1. Click **Contribute to this TAB**.
  2. Briefly click **SOL** or **JUP** in the token selector to highlight the **Token Market Intelligence** panel powered by CoinGecko's Onchain DEX API (live reference price, DEX pool reserves, 24h volume, top Solana pools, freshness timestamp, and clear distinction that Jupiter Swap V2 executes in opt-in Mainnet mode while Devnet uses honest direct Test USDC).
  3. Select **USDC (Test)**, connect Wallet B, enter `10` USDC, and click **Confirm Escrow Deposit**.
  4. Approve in Wallet B and show the **Contribution Confirmed** screen (Screen 06) with the Solana Explorer link and updated **50% funded** progress bar.

---

## 1:45 – 2:25 | Completing the Goal & Releasing Funds (`/tabs/[id]`)

- **Screen**: Return to `/tabs/[id]`, see Wallet B in the on-chain Contributors list, and complete the remaining `10` USDC contribution (from Wallet A or Wallet B).
- **Talk track**:
  > "As soon as the final USDC lands, the Anchor program transitions the TAB to `Funded` and unlocks settlement. Anyone can trigger payout, and the smart contract enforces that 100% of the vault goes strictly to the predetermined recipient."
- **Action**:
  1. Click **Release funds** in the dark-navy Settlement panel and approve.
  2. Status flips to **Completed**, vault balance drops to `0`, and recipient receives the full `20 USDC`.
  3. *(Optional alternative for refund demo)*: Show a short-deadline TAB that expired unfunded, displaying **"Your refund is available."** and clicking **Claim refund** to pull back 100% of the contributor's deposit.

---

## 2:25 – 2:45 | Real Solana Explorer Verification & Close

- **Screen**: Click the **View payout on Solana Explorer** link showing the confirmed Devnet instruction, PDA vault transfer, and recipient token account.
- **Talk track**:
  > "Every balance, contribution, payout, and refund is verified on Solana. CoinGecko gives everyday users clear DEX liquidity intelligence before they pay, and Jupiter Swap V2 handles multi-token conversion on Mainnet. That's **tab.** — thank you!"
