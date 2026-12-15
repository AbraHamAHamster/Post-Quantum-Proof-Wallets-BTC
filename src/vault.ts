import { secp256k1 } from '@noble/curves/secp256k1.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { base64, hex } from '@scure/base'
import { p2wpkh, TEST_NETWORK, Transaction } from '@scure/btc-signer'
import { argon2id } from 'hash-wasm'

const FORMAT = 'lattice-testnet4-v1'
const encode = (s: string) => new TextEncoder().encode(s)
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))
const fingerprint = (pk: Uint8Array) => hex.encode(sha256(pk))
export type Wallet = {
  format: typeof FORMAT
  name: string
  created: number
  address: string
  fingerprint: string
  salt: string
  iv: string
  box: string
}
type Header = Omit<Wallet, 'box'>
type Keys = { bitcoin: Uint8Array; secretKey: Uint8Array; publicKey: Uint8Array }
export function bitcoinKeyInfo(key: Uint8Array) {
  return p2wpkh(secp256k1.getPublicKey(key, true), TEST_NETWORK)
}
function headerBytes(w: Header) {
  return encode(
    JSON.stringify([w.format, w.name, w.created, w.address, w.fingerprint, w.salt, w.iv]),
  )
}
async function derive(password: string, salt: string) {
  if (!globalThis.crypto?.subtle)
    throw new Error('Use HTTPS or localhost to access browser encryption.')
  if (password.trim().length < 12 || password.length > 256)
    throw new Error('Use a password with 12 to 256 characters.')
  const input = encode(password)
  try {
    const bytes = await argon2id({
      password: input,
      salt: base64.decode(salt),
      memorySize: 65536,
      parallelism: 1,
      iterations: 3,
      hashLength: 32,
      outputType: 'binary',
    })
    try {
      return await crypto.subtle.importKey(
        'raw',
        bytes as Uint8Array<ArrayBuffer>,
        'AES-GCM',
        false,
        ['encrypt', 'decrypt'],
      )
    } finally {
      bytes.fill(0)
    }
  } finally {
    input.fill(0)
  }
}
function algorithm(w: Header) {
  return {
    name: 'AES-GCM',
    iv: new Uint8Array(base64.decode(w.iv)),
    additionalData: headerBytes(w),
    tagLength: 128,
  }
}
function validName(name: string) {
  return (
    typeof name === 'string' &&
    !!name.trim() &&
    name.trim() === name &&
    name.length <= 40 &&
    !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(name)
  )
}

// Only these eight fields can leave the vault, even if an imported file has extra properties.
export function parseWallet(input: string): Wallet {
  try {
    if (input.length > 4096) throw Error()
    const { format, name, created, address, fingerprint, salt, iv, box } = JSON.parse(input)
    if (
      format !== FORMAT ||
      !validName(name) ||
      !Number.isSafeInteger(created) ||
      created < 0 ||
      created > 8640000000000000 ||
      typeof address !== 'string' ||
      !/^tb1q[a-z0-9]{38}$/.test(address) ||
      typeof fingerprint !== 'string' ||
      !/^[0-9a-f]{64}$/.test(fingerprint) ||
      base64.decode(salt).length !== 16 ||
      base64.decode(iv).length !== 12 ||
      base64.decode(box).length !== 80
    )
      throw Error()
    return { format, name, created, address, fingerprint, salt, iv, box }
  } catch {
    throw new Error('Choose a valid encrypted Lattice Testnet4 backup.')
  }
}
export async function createWallet(name: string, password: string): Promise<Wallet> {
  name = name.trim()
  if (!validName(name)) throw new Error('Give this wallet a name of 1 to 40 characters.')
  const salt = base64.encode(random(16))
  const key = await derive(password, salt)
  // Independent randomness for secp256k1 and the FIPS 204 seed.
  const payload = random(64)
  try {
    const bitcoin = payload.subarray(0, 32)
    while (!secp256k1.utils.isValidSecretKey(bitcoin)) crypto.getRandomValues(bitcoin)
    const address = bitcoinKeyInfo(bitcoin).address
    const pq = ml_dsa65.keygen(payload.subarray(32))
    pq.secretKey.fill(0)
    const header: Header = {
      format: FORMAT,
      name,
      created: Date.now(),
      address,
      fingerprint: fingerprint(pq.publicKey),
      salt,
      iv: base64.encode(random(12)),
    }
    const sealed = await crypto.subtle.encrypt(algorithm(header), key, payload)
    return { ...header, box: base64.encode(new Uint8Array(sealed)) }
  } finally {
    payload.fill(0)
  }
}

// Decrypted bytes are scoped to a synchronous operation. JS cannot promise complete erasure.
export async function useKeysOnce<T>(
  wallet: Wallet,
  password: string,
  operation: (keys: Keys) => T,
): Promise<T> {
  const key = await derive(password, wallet.salt)
  let payload: Uint8Array
  try {
    payload = new Uint8Array(
      await crypto.subtle.decrypt(
        algorithm(wallet),
        key,
        new Uint8Array(base64.decode(wallet.box)),
      ),
    )
  } catch {
    throw new Error('Incorrect password or damaged wallet backup.')
  }
  try {
    const bitcoin = payload.subarray(0, 32)
    const pq = ml_dsa65.keygen(payload.subarray(32))
    try {
      if (
        bitcoinKeyInfo(bitcoin).address !== wallet.address ||
        fingerprint(pq.publicKey) !== wallet.fingerprint
      )
        throw new Error('The public wallet details do not match the encrypted keys.')
      return operation({ bitcoin, ...pq })
    } finally {
      pq.secretKey.fill(0)
    }
  } finally {
    payload.fill(0)
  }
}
export async function restoreWallet(input: string, password: string) {
  const wallet = parseWallet(input)
  await useKeysOnce(wallet, password, () => true)
  return wallet
}

export type Proof = {
  version: 1
  type: 'message' | 'transaction'
  content: string
  publicKey: string
  signature: string
}
const context = encode('Lattice/Testnet4/ML-DSA-65/v1')
function proofBytes(type: Proof['type'], content: string) {
  return encode(JSON.stringify([type, content]))
}
export function makeProof(keys: Keys, type: Proof['type'], content: string): Proof {
  if (!content.trim() || content.length > (type === 'message' ? 2000 : 40000))
    throw new Error('Invalid content length.')
  const data = proofBytes(type, content)
  const signature = ml_dsa65.sign(data, keys.secretKey, { context })
  if (!ml_dsa65.verify(signature, data, keys.publicKey, { context }))
    throw new Error('Signature self-check failed.')
  return {
    version: 1,
    type,
    content,
    publicKey: base64.encode(keys.publicKey),
    signature: base64.encode(signature),
  }
}
export function verifyProof(input: string, expected: string) {
  try {
    if (input.length > 64000 || !/^[0-9a-f]{64}$/.test(expected)) throw Error()
    const { version, type, content, publicKey, signature } = JSON.parse(input)
    if (
      version !== 1 ||
      !['message', 'transaction'].includes(type) ||
      typeof content !== 'string' ||
      !content.trim() ||
      content.length > (type === 'message' ? 2000 : 40000)
    )
      throw Error()
    const pk = base64.decode(publicKey)
    if (
      fingerprint(pk) !== expected ||
      !ml_dsa65.verify(base64.decode(signature), proofBytes(type, content), pk, { context })
    )
      throw Error()
    if (type === 'message') return { message: content as string }
    const tx = Transaction.fromRaw(hex.decode(content))
    if (tx.hex !== content || !tx.hasWitnesses) throw Error()
    return {
      txid: tx.id,
      outputs: Array.from({ length: tx.outputsLength }, (_, i) => ({
        address: tx.getOutputAddress(i, TEST_NETWORK),
        sats: Number(tx.getOutput(i).amount),
      })),
    }
  } catch {
    throw new Error('Verification failed. Check the trusted fingerprint and the proof file.')
  }
}
