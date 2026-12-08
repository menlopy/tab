use anchor_lang::prelude::*;

pub const MAX_TAB_ID_LEN: usize = 32;
pub const MAX_TITLE_LEN: usize = 64;
pub const MAX_DESCRIPTION_LEN: usize = 256;

pub const TAB_SEED: &[u8] = b"tab";
pub const VAULT_SEED: &[u8] = b"vault";
pub const CONTRIBUTION_SEED: &[u8] = b"contribution";

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum TabStatus {
    /// Actively accepting contributions prior to deadline and funding target.
    Open = 0,
    /// Target reached; funds are locked for permissionless release to `recipient`.
    Funded = 1,
    /// Full vault balance has been transferred to `recipient`. Terminal state.
    Released = 2,
}

#[account]
#[derive(InitSpace)]
pub struct Tab {
    /// Unique identifier chosen by creator (scoped per creator wallet).
    #[max_len(32)]
    pub tab_id: String,
    /// Wallet that created and initialized the TAB.
    pub creator: Pubkey,
    /// Predetermined wallet receiving funds once target is reached.
    pub recipient: Pubkey,
    /// Human-readable purchase title.
    #[max_len(64)]
    pub title: String,
    /// Optional purchase description / context for contributors.
    #[max_len(256)]
    pub description: String,
    /// Funding goal in USDC base units (6 decimals).
    pub target_amount: u64,
    /// Total USDC base units contributed across all participants.
    pub total_contributed: u64,
    /// Unix timestamp (seconds) after which contributions close and refunds open if unfunded.
    pub deadline: i64,
    /// SPL Token mint address accepted by this TAB (Devnet test USDC or Mainnet USDC).
    pub usdc_mint: Pubkey,
    /// Current lifecycle state of the TAB.
    pub status: TabStatus,
    /// Unix timestamp (seconds) when the TAB was created.
    pub created_at: i64,
    /// Canonical PDA bump for this Tab account.
    pub bump: u8,
    /// Canonical PDA bump for the associated USDC Vault token account.
    pub vault_bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Contribution {
    /// Reference to the parent Tab PDA.
    pub tab: Pubkey,
    /// Wallet address of the contributor.
    pub contributor: Pubkey,
    /// Cumulative USDC base units contributed by this wallet to this TAB.
    pub amount: u64,
    /// Whether this contributor has already reclaimed their funds after an expired unfunded TAB.
    pub refunded: bool,
    /// Canonical PDA bump for this Contribution account.
    pub bump: u8,
}
