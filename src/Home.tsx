import {
  ArrowUpRight,
  ArrowRight,
  Box,
  ChartPie,
  ChevronDown,
  Code2,
  Plus,
  Send,
  Settings2,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import { Artwork, Sculpture } from './Artwork'

export type Page = 'generator' | 'portfolio' | 'send' | 'security'
export const repo = 'https://github.com/AbraHamAHamster/lattice-wallet'
export const nav = [
  ['generator', 'Generator', Box],
  ['portfolio', 'Portfolio', ChartPie],
  ['send', 'Send', Send],
  ['security', 'Security', ShieldCheck],
] as const
export const layers = [
  {
    title: 'ML-DSA-65',
    label: 'Post-quantum signatures',
    description:
      'An independent signing key authenticates messages and transaction receipts. Verify each proof against a fingerprint shared through a trusted channel. Bitcoin nodes do not check this signature.',
  },
  {
    title: 'AES-256-GCM',
    label: 'Local key encryption',
    description:
      'Lattice encrypts your Bitcoin private key and post-quantum seed together, on this device. Authentication also detects changes to the saved name, address or fingerprint when you unlock.',
  },
  {
    title: 'Argon2id',
    label: 'Password protection',
    description:
      'A unique salt and a memory-intensive function turn your password into the encryption key. Each attempt uses 64 MiB of memory and three passes. Use a long, unique passphrase.',
  },
]
export type Open = (type: 'create' | 'import' | 'settings' | 'network' | number) => void
export function Header({ open, page }: { open: Open; page: Page }) {
  return (
    <header>
      <div className="wrap header-inner">
        <a href="#generator" className="brand">
          <img src="/mark.svg" alt="" />
          Lattice
        </a>
        <nav aria-label="Main">
          {nav.map(([id, text, Icon]) => (
            <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined}>
              <Icon size={17} />
              {text}
            </a>
          ))}
        </nav>
        <div className="tools">
          <button className="network" onClick={() => open('network')}>
            <i />
            Testnet4
            <ChevronDown size={14} />
          </button>
          <button className="icon settings" aria-label="Settings" onClick={() => open('settings')}>
            <Settings2 size={20} />
          </button>
        </div>
      </div>
    </header>
  )
}
export function Footer() {
  return (
    <footer>
      <div className="wrap footer-inner">
        <span>
          <span className="foot-mark">
            <img src="/mark.svg" alt="" />
            Lattice
          </span>{' '}
          <span className="version">v0.1.0</span>
        </span>
        <span className="foot-note">Testnet4 only · No real funds</span>
        <a href={repo} target="_blank" rel="noreferrer">
          <Code2 size={16} />
          GitHub
          <ArrowUpRight size={14} />
        </a>
      </div>
    </footer>
  )
}
export function WalletButtons({ open }: { open: Open }) {
  return (
    <div className="actions">
      <button className="primary" onClick={() => open('create')}>
        <Plus size={20} />
        Create wallet
      </button>
      <button className="secondary" onClick={() => open('import')}>
        <Upload size={18} />
        Import wallet
      </button>
    </div>
  )
}
export function Home({ open }: { open: Open }) {
  return (
    <main className="wrap home">
      <section className="hero">
        <div className="intro">
          <div className="eyebrow">
            <span className="slashes" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            Post-quantum signing
          </div>
          <h1>
            Bitcoin Wallet
            <br />
            <em>Generator</em>
          </h1>
          <p>
            Create a Bitcoin Testnet4 wallet with locally encrypted keys and post-quantum signatures
            for off-chain proofs.
          </p>
          <WalletButtons open={open} />
        </div>
        <Artwork />
      </section>
      <section className="architecture">
        <div className="section-heading">
          <h2>Security architecture</h2>
          <a href="#security">
            How it works
            <ArrowRight size={16} />
          </a>
        </div>
        <div className="features">
          {layers.map(({ title, label }, i) => (
            <button className="feature" key={title} onClick={() => open(i)}>
              <Sculpture kind={i} />
              <span>
                <strong>{title}</strong>
                <small>{label}</small>
              </span>
              <ArrowUpRight size={17} />
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}
