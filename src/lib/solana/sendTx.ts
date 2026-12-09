import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SendTransactionError,
  Transaction,
} from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";

export interface SignAndBroadcastOptions {
  connection: Connection;
  transaction: Transaction;
  feePayer: PublicKey;
  signTransaction: WalletContextState["signTransaction"];
  sendTransaction: WalletContextState["sendTransaction"];
  networkLabel: string;
  isTestNetwork: boolean;
  onStatus?: (message: string) => void;
}

function extractSimulationError(
  err: unknown,
  logs: string[] | null | undefined
): string {
  const logLines = logs ?? [];

  const anchorLine = logLines.find(
    (line) => line.includes("AnchorError") || line.includes("Error Code:")
  );
  if (anchorLine) {
    return anchorLine.replace(/^Program log:\s*/i, "");
  }

  const insufficientLine = logLines.find((line) =>
    line.toLowerCase().includes("insufficient lamports")
  );
  if (insufficientLine) {
    return `Insufficient SOL balance for account rent and transaction fees (${insufficientLine}).`;
  }

  const programFailed = logLines.find(
    (line) =>
      line.includes("custom program error:") || line.includes("failed:")
  );
  if (programFailed) {
    return programFailed;
  }

  return `Transaction simulation failed: ${JSON.stringify(err)}`;
}

/**
 * Simulates the transaction against the app's configured RPC first, then asks
 * the wallet to sign (`signTransaction`) and broadcasts through the app's RPC
 * (`sendRawTransaction`). This avoids opaque "Unexpected error" failures from
 * wallet-internal RPC endpoints (especially on Solana Devnet).
 */
export async function signAndBroadcastTransaction(
  options: SignAndBroadcastOptions
): Promise<string> {
  const {
    connection,
    transaction,
    feePayer,
    signTransaction,
    sendTransaction,
    networkLabel,
    isTestNetwork,
    onStatus,
  } = options;

  onStatus?.("Checking SOL balance and simulating transaction...");

  const lamports = await connection.getBalance(feePayer, "confirmed");
  if (lamports < 10_000) {
    const solStr = (lamports / LAMPORTS_PER_SOL).toFixed(4);
    throw new Error(
      isTestNetwork
        ? `Your connected wallet has ${solStr} SOL on ${networkLabel}. Fund it with Devnet SOL (e.g. faucet.solana.com) to cover transaction fees and escrow account rent.`
        : `Your connected wallet has ${solStr} SOL on ${networkLabel}, which is not enough for transaction fees and account rent.`
    );
  }

  const latest = await connection.getLatestBlockhash("confirmed");
  transaction.feePayer = feePayer;
  transaction.recentBlockhash = latest.blockhash;

  const sim = await connection.simulateTransaction(transaction);
  if (sim.value.err) {
    throw new Error(extractSimulationError(sim.value.err, sim.value.logs));
  }

  onStatus?.("Waiting for wallet approval...");

  let signature: string;
  try {
    if (signTransaction) {
      const signed = await signTransaction(transaction);
      onStatus?.("Broadcasting transaction to Solana...");
      signature = await connection.sendRawTransaction(signed.serialize(), {
        skipPreflight: false,
        preflightCommitment: "confirmed",
        maxRetries: 3,
      });
    } else {
      signature = await sendTransaction(transaction, connection);
    }
  } catch (err) {
    if (err instanceof SendTransactionError) {
      const logs = await err.getLogs(connection).catch(() => err.logs ?? []);
      throw new Error(extractSimulationError(err.message, logs));
    }
    throw err;
  }

  onStatus?.("Confirming transaction on Solana...");

  const confirmation = await connection.confirmTransaction(
    {
      signature,
      blockhash: latest.blockhash,
      lastValidBlockHeight: latest.lastValidBlockHeight,
    },
    "confirmed"
  );

  if (confirmation.value.err) {
    throw new Error(
      `Transaction failed on-chain: ${JSON.stringify(confirmation.value.err)}`
    );
  }

  return signature;
}
