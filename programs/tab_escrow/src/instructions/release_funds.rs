use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

use crate::errors::TabError;
use crate::state::{Tab, TabStatus, TAB_SEED, VAULT_SEED};

#[derive(Accounts)]
pub struct ReleaseFunds<'info> {
    /// Any signer may trigger settlement once fully funded; funds ALWAYS go to `tab.recipient`.
    pub caller: Signer<'info>,

    #[account(
        mut,
        seeds = [TAB_SEED, tab.creator.as_ref(), tab.tab_id.as_bytes()],
        bump = tab.bump,
        has_one = usdc_mint @ TabError::InvalidMint
    )]
    pub tab: Account<'info, Tab>,

    #[account(address = tab.usdc_mint @ TabError::InvalidMint)]
    pub usdc_mint: Account<'info, Mint>,

    #[account(
        mut,
        seeds = [VAULT_SEED, tab.key().as_ref()],
        bump = tab.vault_bump,
        token::mint = usdc_mint,
        token::authority = tab
    )]
    pub vault: Account<'info, TokenAccount>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = tab.recipient
    )]
    pub recipient_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[event]
pub struct FundsReleased {
    pub tab: Pubkey,
    pub recipient: Pubkey,
    pub amount: u64,
    pub triggered_by: Pubkey,
}

pub fn handler(ctx: Context<ReleaseFunds>) -> Result<()> {
    let tab = &mut ctx.accounts.tab;

    require!(tab.status != TabStatus::Released, TabError::AlreadyReleased);
    require!(
        tab.status == TabStatus::Funded && tab.total_contributed >= tab.target_amount,
        TabError::TargetNotReached
    );

    let release_amount = ctx.accounts.vault.amount;
    require!(
        release_amount >= tab.target_amount,
        TabError::InsufficientVaultBalance
    );

    // Checks-effects-interactions: mark Released before CPI transfer
    tab.status = TabStatus::Released;

    let creator_key = tab.creator;
    let tab_id_bytes = tab.tab_id.as_bytes();
    let bump = [tab.bump];
    let signer_seeds: &[&[&[u8]]] = &[&[TAB_SEED, creator_key.as_ref(), tab_id_bytes, &bump]];

    let cpi_accounts = Transfer {
        from: ctx.accounts.vault.to_account_info(),
        to: ctx.accounts.recipient_token_account.to_account_info(),
        authority: tab.to_account_info(),
    };
    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        cpi_accounts,
        signer_seeds,
    );
    token::transfer(cpi_ctx, release_amount)?;

    emit!(FundsReleased {
        tab: tab.key(),
        recipient: tab.recipient,
        amount: release_amount,
        triggered_by: ctx.accounts.caller.key(),
    });

    Ok(())
}
