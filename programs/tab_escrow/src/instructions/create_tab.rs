use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use crate::errors::TabError;
use crate::state::{
    Tab, TabStatus, MAX_DESCRIPTION_LEN, MAX_TAB_ID_LEN, MAX_TITLE_LEN, TAB_SEED, VAULT_SEED,
};

#[derive(Accounts)]
#[instruction(tab_id: String)]
pub struct CreateTab<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    /// SPL Token USDC mint (standard SPL Token program)
    pub usdc_mint: Account<'info, Mint>,

    #[account(
        init,
        payer = creator,
        space = 8 + Tab::INIT_SPACE,
        seeds = [TAB_SEED, creator.key().as_ref(), tab_id.as_bytes()],
        bump
    )]
    pub tab: Account<'info, Tab>,

    #[account(
        init,
        payer = creator,
        token::mint = usdc_mint,
        token::authority = tab,
        seeds = [VAULT_SEED, tab.key().as_ref()],
        bump
    )]
    pub vault: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[event]
pub struct TabCreated {
    pub tab: Pubkey,
    pub tab_id: String,
    pub creator: Pubkey,
    pub recipient: Pubkey,
    pub usdc_mint: Pubkey,
    pub target_amount: u64,
    pub deadline: i64,
    pub created_at: i64,
}

pub fn handler(
    ctx: Context<CreateTab>,
    tab_id: String,
    title: String,
    description: String,
    target_amount: u64,
    deadline: i64,
    recipient: Pubkey,
) -> Result<()> {
    let clock = Clock::get()?;

    require!(
        !tab_id.is_empty() && tab_id.len() <= MAX_TAB_ID_LEN,
        TabError::InvalidTabId
    );
    require!(
        !title.trim().is_empty() && title.len() <= MAX_TITLE_LEN,
        TabError::InvalidTitle
    );
    require!(
        description.len() <= MAX_DESCRIPTION_LEN,
        TabError::DescriptionTooLong
    );
    require!(target_amount > 0, TabError::InvalidTargetAmount);
    require!(deadline > clock.unix_timestamp, TabError::InvalidDeadline);
    require!(recipient != Pubkey::default(), TabError::InvalidRecipient);

    let tab = &mut ctx.accounts.tab;
    tab.tab_id = tab_id.clone();
    tab.creator = ctx.accounts.creator.key();
    tab.recipient = recipient;
    tab.title = title;
    tab.description = description;
    tab.target_amount = target_amount;
    tab.total_contributed = 0;
    tab.deadline = deadline;
    tab.usdc_mint = ctx.accounts.usdc_mint.key();
    tab.status = TabStatus::Open;
    tab.created_at = clock.unix_timestamp;
    tab.bump = ctx.bumps.tab;
    tab.vault_bump = ctx.bumps.vault;

    emit!(TabCreated {
        tab: tab.key(),
        tab_id,
        creator: tab.creator,
        recipient: tab.recipient,
        usdc_mint: tab.usdc_mint,
        target_amount: tab.target_amount,
        deadline: tab.deadline,
        created_at: tab.created_at,
    });

    Ok(())
}
