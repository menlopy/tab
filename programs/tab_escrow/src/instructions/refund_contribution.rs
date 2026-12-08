use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

use crate::errors::TabError;
use crate::state::{Contribution, Tab, TabStatus, CONTRIBUTION_SEED, TAB_SEED, VAULT_SEED};

#[derive(Accounts)]
pub struct RefundContribution<'info> {
    #[account(mut)]
    pub contributor: Signer<'info>,

    #[account(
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
        seeds = [CONTRIBUTION_SEED, tab.key().as_ref(), contributor.key().as_ref()],
        bump = contribution.bump,
        has_one = tab,
        has_one = contributor
    )]
    pub contribution: Account<'info, Contribution>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = contributor
    )]
    pub contributor_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[event]
pub struct ContributionRefunded {
    pub tab: Pubkey,
    pub contributor: Pubkey,
    pub amount: u64,
}

pub fn handler(ctx: Context<RefundContribution>) -> Result<()> {
    let clock = Clock::get()?;
    let tab = &ctx.accounts.tab;
    let contribution = &mut ctx.accounts.contribution;

    require!(
        clock.unix_timestamp >= tab.deadline,
        TabError::DeadlineNotReached
    );
    require!(
        tab.status == TabStatus::Open && tab.total_contributed < tab.target_amount,
        TabError::RefundNotEligible
    );
    require!(!contribution.refunded, TabError::AlreadyRefunded);
    require!(contribution.amount > 0, TabError::ZeroContribution);

    let refund_amount = contribution.amount;
    require!(
        ctx.accounts.vault.amount >= refund_amount,
        TabError::InsufficientVaultBalance
    );

    // Checks-effects-interactions: mark refunded before CPI transfer
    contribution.refunded = true;

    let creator_key = tab.creator;
    let tab_id_bytes = tab.tab_id.as_bytes();
    let bump = [tab.bump];
    let signer_seeds: &[&[&[u8]]] = &[&[TAB_SEED, creator_key.as_ref(), tab_id_bytes, &bump]];

    let cpi_accounts = Transfer {
        from: ctx.accounts.vault.to_account_info(),
        to: ctx.accounts.contributor_token_account.to_account_info(),
        authority: tab.to_account_info(),
    };
    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        cpi_accounts,
        signer_seeds,
    );
    token::transfer(cpi_ctx, refund_amount)?;

    emit!(ContributionRefunded {
        tab: tab.key(),
        contributor: contribution.contributor,
        amount: refund_amount,
    });

    Ok(())
}
