use anchor_lang::prelude::*;

pub mod errors;
pub mod instructions;
pub mod state;

use instructions::*;

// Replace with your deployed program ID after running `anchor keys sync` / `anchor deploy`.
declare_id!("6ftxoy9LqCNQrmEbr7YbPYMEu1t5446ey23djLwLvKNW");

#[program]
pub mod tab_escrow {
    use super::*;

    /// Creates a new TAB escrow account and its PDA-controlled USDC vault.
    pub fn create_tab(
        ctx: Context<CreateTab>,
        tab_id: String,
        title: String,
        description: String,
        target_amount: u64,
        deadline: i64,
        recipient: Pubkey,
    ) -> Result<()> {
        instructions::create_tab::handler(
            ctx,
            tab_id,
            title,
            description,
            target_amount,
            deadline,
            recipient,
        )
    }

    /// Deposits SPL USDC from a contributor into the TAB escrow vault.
    /// Multiple contributions from the same wallet are aggregated into one Contribution PDA.
    pub fn contribute_usdc(ctx: Context<ContributeUsdc>, amount: u64) -> Result<()> {
        instructions::contribute_usdc::handler(ctx, amount)
    }

    /// Releases the full vault balance to the predetermined `recipient` once the target is met.
    /// Permissionlessly callable; destination is strictly constrained to `tab.recipient`.
    pub fn release_funds(ctx: Context<ReleaseFunds>) -> Result<()> {
        instructions::release_funds::handler(ctx)
    }

    /// Reclaims a contributor's exact deposited USDC if the deadline expired without reaching the goal.
    pub fn refund_contribution(ctx: Context<RefundContribution>) -> Result<()> {
        instructions::refund_contribution::handler(ctx)
    }
}
