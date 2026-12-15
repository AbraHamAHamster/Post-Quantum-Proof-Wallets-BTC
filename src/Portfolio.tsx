import { useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  RefreshCw,
  WalletMinimal,
  LockKeyhole,
} from 'lucide-react'
import {
  WalletButtons,
  Empty,
  ErrorText,
  PageTitle,
  Spinner,
  money,
  short,
  message,
} from './components'
import type { Wallet } from './vault'
import type { Balance } from './bitcoin'
import type { Preferences, DialogType } from './Dialogs'

export type AccountProps = {
  wallets: Wallet[]
  balances: Record<string, Balance>
  refresh: (w: Wallet) => Promise<Balance>
  open: (d: DialogType) => void
  choose: (w: Wallet) => void
}
export function Portfolio({
  wallets,
  open,
  balances,
  refresh,
  choose,
  preferences,
  update,
}: AccountProps & { preferences: Preferences; update: (p: Preferences) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { btc, hide } = preferences
  const format = (sats?: number) => (hide ? '••••••' : sats === undefined ? '—' : money(sats, btc))
  const known = wallets.filter((w) => balances[w.address])
  const total =
    known.length === wallets.length
      ? known.reduce((n, w) => n + balances[w.address].confirmed, 0)
      : undefined
  const pending = known.reduce((n, w) => n + balances[w.address].pending, 0)
  const lastSync = known.length ? Math.min(...known.map((w) => balances[w.address].timestamp)) : 0
  return (
    <main className="wrap page">
      <PageTitle title="Portfolio">{!!wallets.length && <WalletButtons open={open} />}</PageTitle>
      {!wallets.length ? (
        <Empty open={open} />
      ) : (
        <>
          <div className="panel summary">
            <div>
              <button
                className="balance-label"
                onClick={() => update({ ...preferences, hide: !hide })}
              >
                Confirmed balance{hide ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
              <div className="total">{format(total)}</div>
              <small>
                {pending ? format(pending) + ' pending · ' : ''}
                {total === undefined
                  ? 'Refresh to check balances'
                  : 'Checked ' + new Date(lastSync).toLocaleTimeString()}
              </small>
            </div>
            <div className="refresh">
              <button
                className="secondary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  setError('')
                  for (const w of wallets) {
                    try {
                      await refresh(w)
                    } catch (err) {
                      setError(message(err))
                    }
                  }
                  setBusy(false)
                }}
              >
                {busy ? <Spinner /> : <RefreshCw size={16} />}Refresh balances
              </button>
              <small>Shares public addresses with mempool.space</small>
            </div>
          </div>
          <ErrorText error={error} />
          <h2 className="list-heading">
            My wallets <span>{wallets.length}</span>
          </h2>
          <div className="wallet-list" role="list" aria-label="Wallets">
            <div className="column-labels" aria-hidden="true">
              <span>Wallet</span>
              <span>Protection</span>
              <span>Balance</span>
              <span>Actions</span>
            </div>
            {wallets.map((w) => {
              const b = balances[w.address]
              return (
                <div className="wallet-row" role="listitem" key={w.address}>
                  <button className="identity" onClick={() => open({ mode: 'details', wallet: w })}>
                    <span className="tile">
                      <WalletMinimal size={22} />
                    </span>
                    <span>
                      <strong>{w.name}</strong>
                      <code>{short(w.address)}</code>
                    </span>
                  </button>
                  <div className="protection">
                    <LockKeyhole size={13} />
                    {w.kem ? 'Password + key file' : 'Password only'}
                  </div>
                  <div className="amount">
                    <strong>{format(b?.confirmed)}</strong>
                    <small>
                      {b ? (b.pending ? format(b.pending) + ' pending' : 'Confirmed') : 'Unchecked'}
                    </small>
                  </div>
                  <div className="actions">
                    <button
                      className="receive-action"
                      onClick={() => open({ mode: 'details', wallet: w })}
                    >
                      <ArrowDownLeft size={17} />
                      Receive
                    </button>
                    <a className="send-action" href="#send" onClick={() => choose(w)}>
                      <ArrowUpRight size={17} />
                      Send
                    </a>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </main>
  )
}
