import { useState } from 'react'
import { ArrowUpRight, ChevronDown, Settings, ShieldCheck } from 'lucide-react'
import { Artwork } from './Artwork'
import { WalletForm } from './WalletForm'
import type { DialogType } from './Dialogs'
import type { Wallet } from './vault'

export type Page = 'generator' | 'portfolio' | 'send' | 'security'
export const repo = 'https://github.com/AbraHamAHamster/Post-Quantum-Proof-Wallets-BTC'
export const nav = [
  ['generator', 'Generator'],
  ['portfolio', 'Portfolio'],
  ['send', 'Send'],
  ['security', 'Security'],
] as const
export type Open = (type: 'create' | 'import' | 'settings' | 'network') => void
export function Header({ open, page }: { open: Open; page: Page }) {
  return (
    <header>
      <div className="shell header-inner">
        <a className="brand" href="#generator">
          <img src="/mark.svg" alt="" />
          Lattice
        </a>
        <nav aria-label="Main">
          {nav.map(([id, text]) => (
            <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined}>
              {text}
            </a>
          ))}
        </nav>
        <div className="tools">
          <button className="network" onClick={() => open('network')}>
            <span aria-hidden="true" />
            Testnet4
            <ChevronDown size={14} />
          </button>
          <button className="settings" aria-label="Settings" onClick={() => open('settings')}>
            <Settings size={20} />
          </button>
        </div>
      </div>
    </header>
  )
}
export function Footer() {
  return (
    <footer>
      <div className="shell footer-inner">
        <span>
          <ShieldCheck size={16} />
          Testnet4 only. No real funds.
        </span>
        <div>
          <a href={repo + '/blob/main/SECURITY.md'} target="_blank" rel="noreferrer">
            Security guide
            <ArrowUpRight size={14} />
          </a>
          <a href={repo} target="_blank" rel="noreferrer">
            GitHub
            <ArrowUpRight size={14} />
          </a>
        </div>
      </div>
    </footer>
  )
}

type HomeProps = { open: (d: DialogType) => void; count: number; reload: () => void }
export function Home({ open, count, reload }: HomeProps) {
  const [fresh, setFresh] = useState(true)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  function onSuccess(wallet: Wallet) {
    reload()
    setRevision((n) => n + 1)
    open({ mode: fresh ? 'created' : 'restored', wallet })
  }
  return (
    <main className="home">
      <Artwork />
      <section className="setup" aria-labelledby="setup-title">
        <h1 id="setup-title">{fresh ? 'Create a Bitcoin wallet' : 'Import a Bitcoin wallet'}</h1>
        <p>
          {fresh
            ? 'Your keys are encrypted and stored on this device.'
            : 'Restore a Testnet4 wallet from a Lattice backup.'}
        </p>
        <WalletForm
          key={String(fresh) + revision}
          fresh={fresh}
          busy={busy}
          setBusy={setBusy}
          count={count}
          onSuccess={onSuccess}
        />
        <div className="mode">
          {fresh ? 'Already have a wallet?' : 'Need a new wallet?'}{' '}
          <button disabled={busy} onClick={() => setFresh(!fresh)}>
            {fresh ? 'Import wallet' : 'Create wallet'}
          </button>
        </div>
      </section>
    </main>
  )
}
