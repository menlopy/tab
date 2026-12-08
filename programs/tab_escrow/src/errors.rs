use anchor_lang::prelude::*;

#[error_code]
pub enum TabError {
    #[msg("TAB identifier must be between 1 and 32 characters.")]
    InvalidTabId,
    #[msg("Title must be between 1 and 64 characters.")]
    InvalidTitle,
    #[msg("Description must not exceed 256 characters.")]
    DescriptionTooLong,
    #[msg("Target amount must be greater than zero.")]
    InvalidTargetAmount,
    #[msg("Deadline must be strictly in the future.")]
    InvalidDeadline,
    #[msg("Recipient wallet address is invalid.")]
    InvalidRecipient,
    #[msg("Contribution amount must be greater than zero.")]
    InvalidContributionAmount,
    #[msg("This TAB is no longer open for contributions.")]
    TabNotOpen,
    #[msg("The deadline for this TAB has already passed.")]
    DeadlinePassed,
    #[msg("Contribution exceeds the remaining funding target.")]
    ExceedsRemainingTarget,
    #[msg("Arithmetic overflow occurred during accounting.")]
    MathOverflow,
    #[msg("Arithmetic underflow occurred during accounting.")]
    MathUnderflow,
    #[msg("Funds have already been released to the recipient.")]
    AlreadyReleased,
    #[msg("Funding target has not been reached yet.")]
    TargetNotReached,
    #[msg("Escrow vault balance is lower than expected.")]
    InsufficientVaultBalance,
    #[msg("Refunds are only available after the deadline has passed.")]
    DeadlineNotReached,
    #[msg("Refunds are unavailable because this TAB reached its funding target.")]
    RefundNotEligible,
    #[msg("This contribution has already been refunded.")]
    AlreadyRefunded,
    #[msg("No refundable contribution balance exists for this wallet.")]
    ZeroContribution,
    #[msg("Token mint does not match the TAB's configured USDC mint.")]
    InvalidMint,
    #[msg("Vault account does not match the TAB's escrow vault.")]
    InvalidVault,
}
