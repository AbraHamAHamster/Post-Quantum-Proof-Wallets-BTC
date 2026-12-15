import test from 'node:test'
import assert from 'node:assert/strict'
import { createWallet, restoreWallet, useKeysOnce, makeProof, verifyProof } from '../src/vault.ts'
const password = crypto.randomUUID()
test('recover both identities, authenticate metadata, reject modified backups and wrong passwords', async () => {
  const wallet = await createWallet('Test wallet', password)
  const json = JSON.stringify(wallet)
  assert.match(wallet.address, /^tb1q/)
  assert.ok(!json.includes(password))
  assert.deepEqual(await restoreWallet(json, password), wallet)
  await assert.rejects(restoreWallet(json, crypto.randomUUID()), /Incorrect/)
  await assert.rejects(restoreWallet(json.replace('Test wallet', 'Attacker'), password), /damaged/)
  await assert.rejects(
    restoreWallet(
      JSON.stringify({
        ...wallet,
        box: wallet.box.replace(/^./, wallet.box.startsWith('A') ? 'B' : 'A'),
      }),
      password,
    ),
  )
  await assert.rejects(restoreWallet('{"format":"other"}', password))
  await assert.rejects(createWallet('Test', 'too short'), /password/)
})
test('ML-DSA authenticates content with a separately trusted fingerprint', async () => {
  const w = await createWallet('Example', password)
  const proof = await useKeysOnce(w, password, (keys) => makeProof(keys, 'message', 'hello'))
  assert.deepEqual(verifyProof(JSON.stringify(proof), w.fingerprint), { message: 'hello' })
  assert.throws(() => verifyProof(JSON.stringify(proof), '0'.repeat(64)))
  assert.throws(() => verifyProof(JSON.stringify({ ...proof, content: 'modified' }), w.fingerprint))
  assert.throws(() => verifyProof(JSON.stringify({ ...proof, type: 'transaction' }), w.fingerprint))
})

test('ML-KEM file protection requires the original secret and password together', async () => {
  const { newKeyFile } = await import('../src/vault.ts')
  const file = () => new File([JSON.stringify(newKeyFile())], 'factor.key.json')
  const factor = file()
  const wallet = await createWallet('Protected', password, factor)
  const json = JSON.stringify(wallet)
  assert.ok(wallet.kem)
  assert.ok(!json.includes(JSON.parse(await factor.text()).seed))
  await assert.rejects(restoreWallet(json, password), /key file/)
  await assert.rejects(restoreWallet(json, password, file()), /mismatched/)
  await assert.rejects(restoreWallet(json, crypto.randomUUID(), factor), /Incorrect/)
  await assert.rejects(restoreWallet(JSON.stringify({ ...wallet, kem: undefined }), password))
  assert.deepEqual(await restoreWallet(json, password, factor), wallet)
  const proof = await useKeysOnce(wallet, password, (k) => makeProof(k, 'message', 'test'), factor)
  assert.deepEqual(verifyProof(JSON.stringify(proof), wallet.fingerprint), { message: 'test' })
})
