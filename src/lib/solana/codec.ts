import { PublicKey } from "@solana/web3.js";

/**
 * Exact 8-byte Anchor discriminators computed as sha256("<namespace>:<name>")[0..8].
 */
export const DISCRIMINATORS = {
  createTab: new Uint8Array([251, 34, 208, 120, 65, 190, 194, 172]),
  contributeUsdc: new Uint8Array([164, 188, 213, 177, 79, 222, 120, 27]),
  releaseFunds: new Uint8Array([225, 88, 91, 108, 126, 52, 2, 26]),
  refundContribution: new Uint8Array([110, 148, 182, 9, 237, 155, 222, 1]),
  tabAccount: new Uint8Array([194, 242, 40, 53, 214, 169, 9, 172]),
  contributionAccount: new Uint8Array([182, 187, 14, 111, 72, 167, 242, 212]),
} as const;

export type TabOnChainStatus = "open" | "funded" | "released";

export type TabUiState =
  | "open"
  | "funded_ready"
  | "completed"
  | "expired_refundable"
  | "expired_no_funds";

export interface TabAccountData {
  address: string;
  tabId: string;
  creator: string;
  recipient: string;
  title: string;
  description: string;
  targetAmount: bigint;
  totalContributed: bigint;
  deadline: number;
  usdcMint: string;
  status: TabOnChainStatus;
  createdAt: number;
  bump: number;
  vaultBump: number;
}

export interface ContributionAccountData {
  address: string;
  tab: string;
  contributor: string;
  amount: bigint;
  refunded: boolean;
  bump: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function encodeBorshString(value: string): Uint8Array {
  const utf8 = textEncoder.encode(value);
  const lenBuf = new Uint8Array(4);
  new DataView(lenBuf.buffer).setUint32(0, utf8.length, true);
  return concatBytes([lenBuf, utf8]);
}

function encodeU64(value: bigint): Uint8Array {
  if (value < BigInt(0)) {
    throw new Error("u64 cannot be negative");
  }
  const buf = new Uint8Array(8);
  new DataView(buf.buffer).setBigUint64(0, value, true);
  return buf;
}

function encodeI64(value: bigint): Uint8Array {
  const buf = new Uint8Array(8);
  new DataView(buf.buffer).setBigInt64(0, value, true);
  return buf;
}

export function encodeCreateTabData(params: {
  tabId: string;
  title: string;
  description: string;
  targetAmount: bigint;
  deadline: number;
  recipient: PublicKey;
}): Buffer {
  const bytes = concatBytes([
    DISCRIMINATORS.createTab,
    encodeBorshString(params.tabId),
    encodeBorshString(params.title),
    encodeBorshString(params.description),
    encodeU64(params.targetAmount),
    encodeI64(BigInt(Math.floor(params.deadline))),
    params.recipient.toBytes(),
  ]);
  return Buffer.from(bytes);
}

export function encodeContributeUsdcData(amount: bigint): Buffer {
  const bytes = concatBytes([
    DISCRIMINATORS.contributeUsdc,
    encodeU64(amount),
  ]);
  return Buffer.from(bytes);
}

export function encodeReleaseFundsData(): Buffer {
  return Buffer.from(DISCRIMINATORS.releaseFunds);
}

export function encodeRefundContributionData(): Buffer {
  return Buffer.from(DISCRIMINATORS.refundContribution);
}

function matchesDiscriminator(
  data: Uint8Array,
  expected: Uint8Array
): boolean {
  if (data.length < 8) return false;
  for (let i = 0; i < 8; i++) {
    if (data[i] !== expected[i]) return false;
  }
  return true;
}

class BorshReader {
  private view: DataView;
  private bytes: Uint8Array;
  private offset = 0;

  constructor(data: Uint8Array, startOffset = 0) {
    this.bytes = data;
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    this.offset = startOffset;
  }

  readU8(): number {
    const val = this.view.getUint8(this.offset);
    this.offset += 1;
    return val;
  }

  readBool(): boolean {
    return this.readU8() !== 0;
  }

  readU32(): number {
    const val = this.view.getUint32(this.offset, true);
    this.offset += 4;
    return val;
  }

  readU64(): bigint {
    const val = this.view.getBigUint64(this.offset, true);
    this.offset += 8;
    return val;
  }

  readI64(): bigint {
    const val = this.view.getBigInt64(this.offset, true);
    this.offset += 8;
    return val;
  }

  readString(): string {
    const len = this.readU32();
    const slice = this.bytes.subarray(this.offset, this.offset + len);
    this.offset += len;
    return textDecoder.decode(slice);
  }

  readPubkey(): PublicKey {
    const slice = this.bytes.subarray(this.offset, this.offset + 32);
    this.offset += 32;
    return new PublicKey(slice);
  }
}

export function decodeTabAccount(
  address: string,
  rawData: Uint8Array
): TabAccountData | null {
  if (!matchesDiscriminator(rawData, DISCRIMINATORS.tabAccount)) {
    return null;
  }

  try {
    const reader = new BorshReader(rawData, 8);
    const tabId = reader.readString();
    const creator = reader.readPubkey().toBase58();
    const recipient = reader.readPubkey().toBase58();
    const title = reader.readString();
    const description = reader.readString();
    const targetAmount = reader.readU64();
    const totalContributed = reader.readU64();
    const deadline = Number(reader.readI64());
    const usdcMint = reader.readPubkey().toBase58();
    const statusByte = reader.readU8();
    const createdAt = Number(reader.readI64());
    const bump = reader.readU8();
    const vaultBump = reader.readU8();

    const status: TabOnChainStatus =
      statusByte === 2 ? "released" : statusByte === 1 ? "funded" : "open";

    return {
      address,
      tabId,
      creator,
      recipient,
      title,
      description,
      targetAmount,
      totalContributed,
      deadline,
      usdcMint,
      status,
      createdAt,
      bump,
      vaultBump,
    };
  } catch {
    return null;
  }
}

export function decodeContributionAccount(
  address: string,
  rawData: Uint8Array
): ContributionAccountData | null {
  if (!matchesDiscriminator(rawData, DISCRIMINATORS.contributionAccount)) {
    return null;
  }

  try {
    const reader = new BorshReader(rawData, 8);
    const tab = reader.readPubkey().toBase58();
    const contributor = reader.readPubkey().toBase58();
    const amount = reader.readU64();
    const refunded = reader.readBool();
    const bump = reader.readU8();

    return {
      address,
      tab,
      contributor,
      amount,
      refunded,
      bump,
    };
  } catch {
    return null;
  }
}

export function getTabUiState(
  tab: TabAccountData,
  nowUnix: number = Math.floor(Date.now() / 1000)
): TabUiState {
  if (tab.status === "released") {
    return "completed";
  }
  if (tab.status === "funded" || tab.totalContributed >= tab.targetAmount) {
    return "funded_ready";
  }
  if (nowUnix >= tab.deadline) {
    return tab.totalContributed > BigInt(0)
      ? "expired_refundable"
      : "expired_no_funds";
  }
  return "open";
}
