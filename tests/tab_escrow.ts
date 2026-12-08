import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
} from "@solana/web3.js";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  getAccount,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { expect } from "chai";

const TAB_SEED = Buffer.from("tab");
const VAULT_SEED = Buffer.from("vault");
const CONTRIBUTION_SEED = Buffer.from("contribution");

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("tab_escrow", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.TabEscrow as Program;
  const connection = provider.connection;
  const payer = (provider.wallet as anchor.Wallet).payer;

  let usdcMint: PublicKey;
  let wrongMint: PublicKey;
  let creator: Keypair;
  let recipient: Keypair;
  let contributorA: Keypair;
  let contributorB: Keypair;
  let outsider: Keypair;

  let contributorAToken: PublicKey;
  let contributorBToken: PublicKey;
  let contributorAWrongToken: PublicKey;
  let recipientToken: PublicKey;
  let outsiderToken: PublicKey;

  async function airdrop(pubkey: PublicKey, sol = 2) {
    const sig = await connection.requestAirdrop(
      pubkey,
      sol * anchor.web3.LAMPORTS_PER_SOL
    );
    await connection.confirmTransaction(sig, "confirmed");
  }

  function deriveTabPda(creatorKey: PublicKey, tabId: string): PublicKey {
    return PublicKey.findProgramAddressSync(
      [TAB_SEED, creatorKey.toBuffer(), Buffer.from(tabId)],
      program.programId
    )[0];
  }

  function deriveVaultPda(tabPda: PublicKey): PublicKey {
    return PublicKey.findProgramAddressSync(
      [VAULT_SEED, tabPda.toBuffer()],
      program.programId
    )[0];
  }

  function deriveContributionPda(
    tabPda: PublicKey,
    contributorKey: PublicKey
  ): PublicKey {
    return PublicKey.findProgramAddressSync(
      [CONTRIBUTION_SEED, tabPda.toBuffer(), contributorKey.toBuffer()],
      program.programId
    )[0];
  }

  async function expectFailure(
    promise: Promise<unknown>,
    expectedFragment?: string
  ) {
    let failed = false;
    try {
      await promise;
    } catch (err: unknown) {
      failed = true;
      if (expectedFragment) {
        const message = err instanceof Error ? err.message : String(err);
        expect(message).to.include(expectedFragment);
      }
    }
    expect(failed, "Expected transaction to fail but it succeeded").to.equal(
      true
    );
  }

  before(async () => {
    creator = Keypair.generate();
    recipient = Keypair.generate();
    contributorA = Keypair.generate();
    contributorB = Keypair.generate();
    outsider = Keypair.generate();

    await Promise.all([
      airdrop(creator.publicKey, 5),
      airdrop(recipient.publicKey, 2),
      airdrop(contributorA.publicKey, 5),
      airdrop(contributorB.publicKey, 5),
      airdrop(outsider.publicKey, 2),
    ]);

    usdcMint = await createMint(connection, payer, payer.publicKey, null, 6);
    wrongMint = await createMint(connection, payer, payer.publicKey, null, 6);

    contributorAToken = (
      await getOrCreateAssociatedTokenAccount(
        connection,
        payer,
        usdcMint,
        contributorA.publicKey
      )
    ).address;

    contributorBToken = (
      await getOrCreateAssociatedTokenAccount(
        connection,
        payer,
        usdcMint,
        contributorB.publicKey
      )
    ).address;

    contributorAWrongToken = (
      await getOrCreateAssociatedTokenAccount(
        connection,
        payer,
        wrongMint,
        contributorA.publicKey
      )
    ).address;

    recipientToken = (
      await getOrCreateAssociatedTokenAccount(
        connection,
        payer,
        usdcMint,
        recipient.publicKey
      )
    ).address;

    outsiderToken = (
      await getOrCreateAssociatedTokenAccount(
        connection,
        payer,
        usdcMint,
        outsider.publicKey
      )
    ).address;

    // Mint 10,000 test USDC (6 decimals) to contributors
    await mintTo(
      connection,
      payer,
      usdcMint,
      contributorAToken,
      payer,
      10_000_000_000
    );
    await mintTo(
      connection,
      payer,
      usdcMint,
      contributorBToken,
      payer,
      10_000_000_000
    );
    await mintTo(
      connection,
      payer,
      wrongMint,
      contributorAWrongToken,
      payer,
      10_000_000_000
    );
  });

  it("1. creates a TAB successfully with valid parameters", async () => {
    const tabId = "airbnb-lisbon-01";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);
    const deadline = Math.floor(Date.now() / 1000) + 3600;
    const targetAmount = new BN(100_000_000); // 100 USDC

    await program.methods
      .createTab(
        tabId,
        "Lisbon Villa Weekend",
        "Group booking for 4 nights near Alfama",
        targetAmount,
        new BN(deadline),
        recipient.publicKey
      )
      .accounts({
        creator: creator.publicKey,
        usdcMint,
        tab: tabPda,
        vault: vaultPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .signers([creator])
      .rpc();

    const tabAccount = await program.account.tab.fetch(tabPda);
    expect(tabAccount.tabId).to.equal(tabId);
    expect(tabAccount.creator.toBase58()).to.equal(creator.publicKey.toBase58());
    expect(tabAccount.recipient.toBase58()).to.equal(recipient.publicKey.toBase58());
    expect(tabAccount.targetAmount.toString()).to.equal("100000000");
    expect(tabAccount.totalContributed.toString()).to.equal("0");
    expect(tabAccount.usdcMint.toBase58()).to.equal(usdcMint.toBase58());
    expect(tabAccount.status).to.deep.equal({ open: {} });
  });

  it("2. rejects TAB creation with zero target amount", async () => {
    const tabId = "invalid-target";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);
    const deadline = Math.floor(Date.now() / 1000) + 3600;

    await expectFailure(
      program.methods
        .createTab(
          tabId,
          "Zero Target",
          "Should fail",
          new BN(0),
          new BN(deadline),
          recipient.publicKey
        )
        .accounts({
          creator: creator.publicKey,
          usdcMint,
          tab: tabPda,
          vault: vaultPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .signers([creator])
        .rpc(),
      "InvalidTargetAmount"
    );
  });

  it("3. rejects TAB creation with a past deadline", async () => {
    const tabId = "past-deadline";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);
    const pastDeadline = Math.floor(Date.now() / 1000) - 60;

    await expectFailure(
      program.methods
        .createTab(
          tabId,
          "Past Deadline",
          "Should fail",
          new BN(50_000_000),
          new BN(pastDeadline),
          recipient.publicKey
        )
        .accounts({
          creator: creator.publicKey,
          usdcMint,
          tab: tabPda,
          vault: vaultPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .signers([creator])
        .rpc(),
      "InvalidDeadline"
    );
  });

  it("4. accepts a valid contribution and updates vault + contribution state", async () => {
    const tabId = "airbnb-lisbon-01";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);
    const contributionPda = deriveContributionPda(tabPda, contributorA.publicKey);

    await program.methods
      .contributeUsdc(new BN(30_000_000)) // 30 USDC
      .accounts({
        contributor: contributorA.publicKey,
        tab: tabPda,
        usdcMint,
        vault: vaultPda,
        contributorTokenAccount: contributorAToken,
        contribution: contributionPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([contributorA])
      .rpc();

    const tabAccount = await program.account.tab.fetch(tabPda);
    const contributionAccount = await program.account.contribution.fetch(
      contributionPda
    );
    const vaultAccount = await getAccount(connection, vaultPda);

    expect(tabAccount.totalContributed.toString()).to.equal("30000000");
    expect(contributionAccount.amount.toString()).to.equal("30000000");
    expect(contributionAccount.refunded).to.equal(false);
    expect(vaultAccount.amount.toString()).to.equal("30000000");
  });

  it("5. safely aggregates multiple contributions from the same user", async () => {
    const tabId = "airbnb-lisbon-01";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);
    const contributionPda = deriveContributionPda(tabPda, contributorA.publicKey);

    await program.methods
      .contributeUsdc(new BN(20_000_000)) // +20 USDC => 50 USDC total for A
      .accounts({
        contributor: contributorA.publicKey,
        tab: tabPda,
        usdcMint,
        vault: vaultPda,
        contributorTokenAccount: contributorAToken,
        contribution: contributionPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([contributorA])
      .rpc();

    const contributionAccount = await program.account.contribution.fetch(
      contributionPda
    );
    const tabAccount = await program.account.tab.fetch(tabPda);
    expect(contributionAccount.amount.toString()).to.equal("50000000");
    expect(tabAccount.totalContributed.toString()).to.equal("50000000");
  });

  it("6. rejects contributions exceeding the remaining target", async () => {
    const tabId = "airbnb-lisbon-01";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);
    const contributionPda = deriveContributionPda(tabPda, contributorB.publicKey);

    await expectFailure(
      program.methods
        .contributeUsdc(new BN(60_000_000)) // only 50 USDC remaining
        .accounts({
          contributor: contributorB.publicKey,
          tab: tabPda,
          usdcMint,
          vault: vaultPda,
          contributorTokenAccount: contributorBToken,
          contribution: contributionPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([contributorB])
        .rpc(),
      "ExceedsRemainingTarget"
    );
  });

  it("7. rejects contributions with an incorrect token mint", async () => {
    const tabId = "airbnb-lisbon-01";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);
    const contributionPda = deriveContributionPda(tabPda, contributorA.publicKey);

    await expectFailure(
      program.methods
        .contributeUsdc(new BN(10_000_000))
        .accounts({
          contributor: contributorA.publicKey,
          tab: tabPda,
          usdcMint: wrongMint,
          vault: vaultPda,
          contributorTokenAccount: contributorAWrongToken,
          contribution: contributionPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([contributorA])
        .rpc()
    );
  });

  it("8. rejects contributions pointing to an incorrect vault", async () => {
    const otherTabId = "other-tab-vault";
    const otherTabPda = deriveTabPda(creator.publicKey, otherTabId);
    const otherVaultPda = deriveVaultPda(otherTabPda);
    const deadline = Math.floor(Date.now() / 1000) + 3600;

    await program.methods
      .createTab(
        otherTabId,
        "Other Tab",
        "Separate vault",
        new BN(50_000_000),
        new BN(deadline),
        recipient.publicKey
      )
      .accounts({
        creator: creator.publicKey,
        usdcMint,
        tab: otherTabPda,
        vault: otherVaultPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .signers([creator])
      .rpc();

    const tabId = "airbnb-lisbon-01";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const contributionPda = deriveContributionPda(tabPda, contributorB.publicKey);

    await expectFailure(
      program.methods
        .contributeUsdc(new BN(10_000_000))
        .accounts({
          contributor: contributorB.publicKey,
          tab: tabPda,
          usdcMint,
          vault: otherVaultPda, // mismatched vault!
          contributorTokenAccount: contributorBToken,
          contribution: contributionPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([contributorB])
        .rpc()
    );
  });

  it("9. completes funding with a second contributor and transitions status to Funded", async () => {
    const tabId = "airbnb-lisbon-01";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);
    const contributionPda = deriveContributionPda(tabPda, contributorB.publicKey);

    await program.methods
      .contributeUsdc(new BN(50_000_000)) // completes 100 USDC target
      .accounts({
        contributor: contributorB.publicKey,
        tab: tabPda,
        usdcMint,
        vault: vaultPda,
        contributorTokenAccount: contributorBToken,
        contribution: contributionPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([contributorB])
      .rpc();

    const tabAccount = await program.account.tab.fetch(tabPda);
    expect(tabAccount.totalContributed.toString()).to.equal("100000000");
    expect(tabAccount.status).to.deep.equal({ funded: {} });
  });

  it("10. prevents releasing funds to an unauthorized recipient token account", async () => {
    const tabId = "airbnb-lisbon-01";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);

    await expectFailure(
      program.methods
        .releaseFunds()
        .accounts({
          caller: outsider.publicKey,
          tab: tabPda,
          usdcMint,
          vault: vaultPda,
          recipientTokenAccount: outsiderToken, // wrong owner
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([outsider])
        .rpc()
    );
  });

  it("11. releases full vault funds to predetermined recipient (permissionless trigger)", async () => {
    const tabId = "airbnb-lisbon-01";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);

    const beforeBal = (await getAccount(connection, recipientToken)).amount;

    await program.methods
      .releaseFunds()
      .accounts({
        caller: outsider.publicKey,
        tab: tabPda,
        usdcMint,
        vault: vaultPda,
        recipientTokenAccount: recipientToken,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([outsider])
      .rpc();

    const afterBal = (await getAccount(connection, recipientToken)).amount;
    const vaultAfter = (await getAccount(connection, vaultPda)).amount;
    const tabAccount = await program.account.tab.fetch(tabPda);

    expect((afterBal - beforeBal).toString()).to.equal("100000000");
    expect(vaultAfter.toString()).to.equal("0");
    expect(tabAccount.status).to.deep.equal({ released: {} });
  });

  it("12. prevents double release of already released funds", async () => {
    const tabId = "airbnb-lisbon-01";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);

    await expectFailure(
      program.methods
        .releaseFunds()
        .accounts({
          caller: recipient.publicKey,
          tab: tabPda,
          usdcMint,
          vault: vaultPda,
          recipientTokenAccount: recipientToken,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([recipient])
        .rpc(),
      "AlreadyReleased"
    );
  });

  it("13-16. enforces deadline expiration, rejects late contributions & early refunds, allows exact refund, and prevents double refund", async () => {
    const tabId = "short-deadline-tab";
    const tabPda = deriveTabPda(creator.publicKey, tabId);
    const vaultPda = deriveVaultPda(tabPda);
    const contributionAPda = deriveContributionPda(tabPda, contributorA.publicKey);
    const contributionBPda = deriveContributionPda(tabPda, contributorB.publicKey);

    const shortDeadline = Math.floor(Date.now() / 1000) + 4;

    await program.methods
      .createTab(
        tabId,
        "Short Window Dinner",
        "Expires in 4 seconds",
        new BN(100_000_000),
        new BN(shortDeadline),
        recipient.publicKey
      )
      .accounts({
        creator: creator.publicKey,
        usdcMint,
        tab: tabPda,
        vault: vaultPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .signers([creator])
      .rpc();

    // Contribute 25 USDC before deadline
    await program.methods
      .contributeUsdc(new BN(25_000_000))
      .accounts({
        contributor: contributorA.publicKey,
        tab: tabPda,
        usdcMint,
        vault: vaultPda,
        contributorTokenAccount: contributorAToken,
        contribution: contributionAPda,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([contributorA])
      .rpc();

    // 13. Reject refund BEFORE deadline
    await expectFailure(
      program.methods
        .refundContribution()
        .accounts({
          contributor: contributorA.publicKey,
          tab: tabPda,
          usdcMint,
          vault: vaultPda,
          contribution: contributionAPda,
          contributorTokenAccount: contributorAToken,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([contributorA])
        .rpc(),
      "DeadlineNotReached"
    );

    // Wait for deadline to pass on validator clock
    await sleep(6000);

    // 14. Reject contribution AFTER deadline
    await expectFailure(
      program.methods
        .contributeUsdc(new BN(10_000_000))
        .accounts({
          contributor: contributorB.publicKey,
          tab: tabPda,
          usdcMint,
          vault: vaultPda,
          contributorTokenAccount: contributorBToken,
          contribution: contributionBPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([contributorB])
        .rpc(),
      "DeadlinePassed"
    );

    // 15. Allow exact refund to original contributor after deadline
    const balBefore = (await getAccount(connection, contributorAToken)).amount;

    await program.methods
      .refundContribution()
      .accounts({
        contributor: contributorA.publicKey,
        tab: tabPda,
        usdcMint,
        vault: vaultPda,
        contribution: contributionAPda,
        contributorTokenAccount: contributorAToken,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([contributorA])
      .rpc();

    const balAfter = (await getAccount(connection, contributorAToken)).amount;
    const contribAfter = await program.account.contribution.fetch(
      contributionAPda
    );

    expect((balAfter - balBefore).toString()).to.equal("25000000");
    expect(contribAfter.refunded).to.equal(true);

    // 16. Reject double refund
    await expectFailure(
      program.methods
        .refundContribution()
        .accounts({
          contributor: contributorA.publicKey,
          tab: tabPda,
          usdcMint,
          vault: vaultPda,
          contribution: contributionAPda,
          contributorTokenAccount: contributorAToken,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([contributorA])
        .rpc(),
      "AlreadyRefunded"
    );
  });
});
