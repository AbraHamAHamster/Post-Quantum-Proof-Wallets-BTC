import test from 'node:test'
import assert from 'node:assert/strict'
import { TEST_NETWORK, Transaction } from '@scure/btc-signer'
import { createWallet, verifyProof } from '../src/vault.ts'
import { planPayment, parseCoins, signPayment, verifyParent } from '../src/bitcoin.ts'

test('P2WPKH transfer, independent proof, parent verification and fee checks', async () => {
  const pw = crypto.randomUUID()
  const from = await createWallet('Source', pw)
  const to = (await createWallet('Recipient', pw)).address
  const tx = new Transaction()
  tx.addOutputAddress(from.address, 50000n, TEST_NETWORK)
  tx.addInput({ txid: '10'.repeat(32), index: 1, finalScriptSig: Uint8Array.of(0) })
  const coin = { txid: tx.id, value: 50000, vout: 0 }
  verifyParent(tx.hex, coin, from.address)
  assert.throws(() => verifyParent(tx.hex, { ...coin, value: 1 }, from.address))
  assert.throws(() => verifyParent(tx.hex, coin, to))
  const data = { ...coin, status: { confirmed: true } }
  const balance = parseCoins([data, { ...coin, vout: 1, status: { confirmed: false } }])
  assert.equal(balance.confirmed, 50000)
  assert.equal(balance.pending, 50000)
  assert.throws(() => parseCoins([data, data]))
  assert.throws(() => parseCoins([{ ...data, value: -1 }]))
  const plan = planPayment(from.address, to, 20000, 2, balance.coins)
  assert.equal(plan.fee, 284)
  assert.equal(plan.amount + plan.change + plan.fee, coin.value)
  assert.throws(() => planPayment(from.address, 'bc1' + to.slice(3), 10000, 1, [coin]))
  assert.throws(() => planPayment(from.address, to, 50000, 1, [coin]))
  assert.throws(() => planPayment(from.address, to, 1, 1, [coin]))
  assert.throws(() => planPayment(from.address, to, 10000.5, 1, [coin]))
  assert.throws(() => planPayment(from.address, to, 10000, 99, [coin]))
  await assert.rejects(signPayment(from, pw, { ...plan, fee: 1 }))
  const signed = await signPayment(from, pw, plan)
  const verified = verifyProof(JSON.stringify(signed.proof), from.fingerprint)
  assert.equal(verified.txid, signed.txid)
  assert.deepEqual(verified.outputs, [
    { address: to, sats: 20000 },
    { address: from.address, sats: plan.change },
  ])
  assert.throws(() => planPayment(from.address, to, 49590, 1, [coin]), /change output/)
  assert.equal(planPayment(from.address, to, 49564, 1, [coin]).change, 294)
  assert.equal(planPayment(from.address, to, 49880, 1, [coin]).change, 0)
})
