import { parseWallet, type Wallet } from './vault.ts'
const PREFIX = 'lattice.wallet.v1.'
export function readWallets() {
  const wallets: Wallet[] = []
  let damaged = false
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PREFIX)) continue
      try {
        const w = parseWallet(localStorage.getItem(key) || '')
        if (key !== PREFIX + w.address) throw Error()
        wallets.push(w)
      } catch {
        damaged = true
      }
    }
  } catch {
    damaged = true
  }
  return { wallets: wallets.sort((a, b) => b.created - a.created), damaged }
}
export function storeWallet(w: Wallet) {
  const id = PREFIX + w.address
  if (localStorage.getItem(id)) throw new Error('This address is already saved in this browser.')
  try {
    localStorage.setItem(id, JSON.stringify(w))
  } catch {
    throw new Error('Could not save the wallet. Check your browser storage settings.')
  }
}
export function removeWallet(w: Wallet) {
  const id = PREFIX + w.address
  if (localStorage.getItem(id) !== JSON.stringify(w))
    throw new Error('Wallet data changed. Reload and try again.')
  localStorage.removeItem(id)
}
