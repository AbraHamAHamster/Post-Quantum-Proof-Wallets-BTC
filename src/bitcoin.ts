import { Address, TEST_NETWORK, OutScript, Transaction } from '@scure/btc-signer'
import { hex } from '@scure/base'
import { useKeysOnce, makeProof, bitcoinKeyInfo, type Wallet } from './vault.ts'

export const EXPLORER = 'https://mempool.space/testnet4'
type Coin = { txid: string; vout: number; value: number }
export type Balance = { confirmed: number; pending: number; coins: Coin[]; timestamp: number }
export type Plan = {
  from: string
  to: string
  amount: number
  rate: number
  inputs: Coin[]
  fee: number
  change: number
}
const LIMIT = 2100000000000000
const idPattern = /^[0-9a-f]{64}$/
const validValue = (n: number) => Number.isSafeInteger(n) && n >= 0 && n <= LIMIT
function scriptFor(address: string) {
  try {
    const decoded = Address(TEST_NETWORK).decode(address)
    if (
      !decoded ||
      !['wpkh', 'wsh', 'tr'].includes(decoded.type) ||
      Address(TEST_NETWORK).encode(decoded) !== address
    )
      throw Error()
    return OutScript.encode(decoded)
  } catch {
    throw new Error('Use a lowercase Testnet4 native SegWit or Taproot address (tb1…).')
  }
}
async function call(path: string, body?: string) {
  try {
    const response = await fetch(EXPLORER + '/api/' + path, {
      method: body ? 'POST' : 'GET',
      body,
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) throw Error()
    return await response.text()
  } catch {
    throw new Error(
      body
        ? 'Broadcast unconfirmed. Check the transaction ID in the explorer before retrying.'
        : 'Testnet4 data unavailable. Check your connection and try again.',
    )
  }
}
export function parseCoins(data: unknown): Balance {
  if (!Array.isArray(data)) throw new Error('Invalid balance response.')
  const seen = new Set<string>()
  const result: Balance = { confirmed: 0, pending: 0, coins: [], timestamp: Date.now() }
  for (const row of data) {
    const { value, vout, txid, status } = row ?? {}
    const outpoint = txid + ':' + vout
    if (
      !validValue(value) ||
      !Number.isSafeInteger(vout) ||
      vout < 0 ||
      vout > 0xffffffff ||
      typeof txid !== 'string' ||
      !idPattern.test(txid) ||
      typeof status?.confirmed !== 'boolean' ||
      seen.has(outpoint)
    )
      throw new Error('Invalid transaction data from the explorer.')
    seen.add(outpoint)
    if (status.confirmed) {
      result.confirmed += value
      if (value > 0) result.coins.push({ txid, vout, value })
    } else result.pending += value
    if (!validValue(result.confirmed + result.pending)) throw new Error('Invalid balance.')
  }
  result.coins.sort((a, b) => b.value - a.value)
  return result
}
export async function fetchBalance(address: string) {
  scriptFor(address)
  const text = await call('address/' + address + '/utxo')
  if (text.length > 3000000) throw new Error('Too many outputs for this wallet.')
  return parseCoins(JSON.parse(text))
}
export function planPayment(
  from: string,
  to: string,
  amount: number,
  rate: number,
  coins: Coin[],
): Plan {
  scriptFor(from)
  const script = scriptFor(to)
  if (from === to) throw new Error('Choose a recipient other than your sending wallet.')
  if (!validValue(amount) || amount < 546)
    throw new Error('Send a whole number of at least 546 sats.')
  if (!Number.isInteger(rate) || rate < 1 || rate > 50)
    throw new Error('Choose a fee rate from 1 to 50 sat/vB.')
  const inputs: Coin[] = []
  let total = 0
  let shortfall = 0
  for (const coin of coins) {
    if (inputs.length >= 50)
      throw new Error('Choose a smaller amount. This app supports up to 50 inputs.')
    inputs.push(coin)
    total += coin.value
    // Worst-case vsize for P2WPKH inputs plus one recipient and optional P2WPKH change.
    const base = 11 + 69 * inputs.length + 9 + script.length
    const excess = total - amount
    if (excess < base * rate) continue
    const change = excess - (base + 31) * rate
    // Don't silently burn a spendable balance when it cannot pay for its own change output.
    if (change < 294 && excess - base * rate >= 294) {
      shortfall = 294 - change
      continue
    }
    return {
      from,
      to,
      amount,
      rate,
      inputs,
      fee: change < 294 ? excess : (base + 31) * rate,
      change: change < 294 ? 0 : change,
    }
  }
  if (shortfall)
    throw new Error(
      'Reduce the amount by at least ' + shortfall + ' sats to leave enough for a change output.',
    )
  throw new Error('Insufficient confirmed funds for this amount and fee.')
}
export function verifyParent(raw: string, coin: Coin, address: string) {
  const tx = Transaction.fromRaw(hex.decode(raw), {
    allowUnknownInputs: true,
    allowUnknownOutputs: true,
  })
  const output = tx.getOutput(coin.vout)
  if (
    tx.id !== coin.txid ||
    output.amount !== BigInt(coin.value) ||
    !output.script ||
    hex.encode(output.script) !== hex.encode(scriptFor(address))
  )
    throw new Error('Input verification failed. Refresh your balance.')
}
export async function validatePlan(plan: Plan) {
  const next = await fetchBalance(plan.from)
  for (const c of plan.inputs) {
    if (!next.coins.some((o) => o.txid === c.txid && o.vout === c.vout && o.value === c.value))
      throw new Error('Your balance changed. Refresh and review again.')
  }
  for (const c of plan.inputs) {
    const raw = await call('tx/' + c.txid + '/hex')
    verifyParent(raw.trim(), c, plan.from)
  }
}
export async function signPayment(w: Wallet, password: string, p: Plan, file?: File | null) {
  const checked = planPayment(w.address, p.to, p.amount, p.rate, p.inputs)
  if (
    p.from !== w.address ||
    checked.inputs.length !== p.inputs.length ||
    checked.fee !== p.fee ||
    checked.change !== p.change
  )
    throw new Error('Payment details changed. Review again.')
  return useKeysOnce(
    w,
    password,
    (keys) => {
      const { script } = bitcoinKeyInfo(keys.bitcoin)
      const tx = new Transaction()
      for (const input of p.inputs) {
        tx.addInput({
          txid: input.txid,
          index: input.vout,
          witnessUtxo: { script, amount: BigInt(input.value) },
        })
      }
      tx.addOutputAddress(p.to, BigInt(p.amount), TEST_NETWORK)
      if (p.change) tx.addOutputAddress(w.address, BigInt(p.change), TEST_NETWORK)
      if (tx.fee !== BigInt(p.fee) || tx.sign(keys.bitcoin) !== p.inputs.length)
        throw new Error('Signing failed.')
      tx.finalize()
      if (tx.vsize * p.rate > p.fee) throw new Error('Fee estimate failed.')
      const raw = hex.encode(tx.extract())
      return { txid: tx.id, raw, proof: makeProof(keys, 'transaction', raw) }
    },
    file,
  )
}
export async function broadcast(signed: { raw: string; txid: string }) {
  const result = await call('tx', signed.raw)
  if (result.trim() !== signed.txid)
    throw new Error('Unrecognized response. Check the transaction ID before retrying.')
}
