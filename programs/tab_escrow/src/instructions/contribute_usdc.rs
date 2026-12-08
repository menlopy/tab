use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

use crate::errors::TabError;
use crate::state::{Contribution, Tab, TabStatus, CONTRIBUTION_SEED, TAB_SEED, VAULT_SEED};

#[derive(Accounts)]
pub struct ContributeUsdc<'info> {
    #[account(mut)]
    pub contributor: Signer<'info>,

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
        token::authority = contributor
    )]
    pub contributor_token_account: Account<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = contributor,
        space = 8 + Contribution::INIT_SPACE,
        seeds = [CONTRIBUTION_SEED, tab.key().as_ref(), contributor.key().as_ref()],
        bump
    )]
    pub contribution: Account<'info, Contribution>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[event]
pub struct ContributionMade {
    pub tab: Pubkey,
    pub contributor: Pubkey,
    pub amount: u64,
    pub contributor_total: u64,
    pub tab_total: u64,
    pub funded: bool,
}

pub fn handler(ctx: Context<ContributeUsdc>, amount: u64) -> Result<()> {
    let clock = Clock::get()?;
    let tab = &mut ctx.accounts.tab;

    require!(tab.status == TabStatus::Open, TabError::TabNotOpen);
    require!(clock.unix_timestamp < tab.deadline, TabError::DeadlinePassed);
    require!(amount > 0, TabError::InvalidContributionAmount);

    let remaining = tab
        .target_amount
        .checked_sub(tab.total_contributed)
        .ok_or(TabError::MathUnderflow)?;
    require!(amount <= remaining, TabError::ExceedsRemainingTarget);

    let contribution = &mut ctx.accounts.contribution;
    require!(!contribution.refunded, TabError::AlreadyRefunded);

    // Initialize metadata on first contribution; verify binding on subsequent ones.
    if contribution.amount == 0 {
        contribution.tab = tab.key();
        contribution.contributor = ctx.accounts.contributor.key();
        contribution.refunded = false;
        contribution.bump = ctx.bumps.contribution;
    } else {
        require_keys_eq!(contribution.tab, tab.key(), TabError::InvalidVault);
        require_keys_eq!(
            contribution.contributor,
            ctx.accounts.contributor.key(),
            TabError::InvalidRecipient
        );
    }

    // Update accounting with checked math
    contribution.amount = contribution
        .amount
        .checked_add(amount)
        .ok_or(TabError::MathOverflow)?;

    tab.total_contributed = tab
        .total_contributed
        .checked_add(amount)
        .ok_or(TabError::MathOverflow)?;

    let funded = tab.total_contributed == tab.target_amount;
    if funded {
        tab.status = TabStatus::Funded;
    }

    // Transfer USDC from contributor into the PDA-controlled vault
    let cpi_accounts = Transfer {
        from: ctx.accounts.contributor_token_account.to_account_info(),
        to: ctx.accounts.vault.to_account_info(),
        authority: ctx.accounts.contributor.to_account_info(),
    };
    let cpi_ctx = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts);
    token::transfer(cpi_ctx, amount)?;

    emit!(ContributionMade {
        tab: tab.key(),
        contributor: contribution.contributor,
        amount,
        contributor_total: contribution.amount,
        tab_total: tab.total_contributed,
        funded,
    });

    Ok(())
}
