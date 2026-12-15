import { useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, CheckCircle2, CircleDot, Trash2 } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { WalletForm } from './WalletForm'
import {
  Backup,
  Code,
  ErrorText,
  Modal,
  Note,
  Password,
  KeyPicker,
  getKeyFile,
  Spinner,
  message,
} from './components'
import { useKeysOnce, type Wallet } from './vault'
import { removeWallet } from './storage'
import { EXPLORER } from './bitcoin'

export type Preferences = { btc: boolean; hide: boolean; motion: boolean }
export type DialogType =
  | 'create'
  | 'import'
  | 'settings'
  | 'network'
  | { mode: 'created' | 'restored' | 'details' | 'remove'; wallet: Wallet }
type Props = {
  dialog: DialogType
  change: (next: DialogType | null) => void
  count: number
  reload: () => void
  preferences: Preferences
  update: (p: Preferences) => void
}

export function Dialogs({ dialog, change, count, reload, preferences, update }: Props) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const close = () => change(null)
  let title: string, body: ReactNode
  if (dialog === 'create' || dialog === 'import') {
    const fresh = dialog === 'create'
    title = fresh ? 'Create wallet' : 'Import wallet'
    body = (
      <WalletForm
        fresh={fresh}
        busy={busy}
        setBusy={setBusy}
        count={count}
        onSuccess={(wallet) => {
          reload()
          change({ mode: fresh ? 'created' : 'restored', wallet })
        }}
      />
    )
  } else if (dialog === 'network') {
    title = 'Bitcoin Testnet4'
    body = (
      <>
        <div className="selected">
          <CircleDot size={18} />
          Testnet4<span>Active network</span>
        </div>
        <p>
          Lattice only uses test coins with no monetary value. Testnet4 shares its address format
          with other Bitcoin test networks. Confirm the network with your recipient.
        </p>
        <Note>
          Balance checks share public addresses with mempool.space. Sending shares the signed
          transaction. Wallet keys and passwords stay in your browser.
        </Note>
        <a className="secondary" target="_blank" rel="noreferrer" href={EXPLORER}>
          Open block explorer
          <ArrowUpRight size={16} />
        </a>
      </>
    )
  } else if (dialog === 'settings') {
    title = 'Settings'
    body = (
      <>
        <label>
          Balance unit
          <select
            value={preferences.btc ? 'btc' : 'sats'}
            onChange={(e) => update({ ...preferences, btc: e.target.value === 'btc' })}
          >
            <option value="sats">Satoshis (sats)</option>
            <option value="btc">Test bitcoin (tBTC)</option>
          </select>
        </label>
        <label className="switch">
          Hide portfolio balances
          <input
            className="toggle"
            type="checkbox"
            checked={preferences.hide}
            onChange={() => update({ ...preferences, hide: !preferences.hide })}
          />
        </label>
        <label className="switch">
          Floating coin animation
          <input
            className="toggle"
            type="checkbox"
            checked={preferences.motion}
            onChange={() => update({ ...preferences, motion: !preferences.motion })}
          />
        </label>
        <Note>
          Keys are decrypted for one operation at a time. Back up your wallets before clearing
          browser data.
        </Note>
        <button className="primary" onClick={close}>
          Done
        </button>
      </>
    )
  } else {
    const { wallet, mode } = dialog
    if (mode === 'remove') {
      title = 'Remove wallet?'
      body = (
        <>
          <p>
            Removing <strong>{wallet.name}</strong> deletes its encrypted keys from this browser.
            Recovery requires a backup file and the password.
          </p>
          {wallet.kem && (
            <small>ML-KEM-768 enabled. Keep your separate key file for recovery.</small>
          )}
          <Backup wallet={wallet} />
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              setBusy(true)
              setError('')
              try {
                await useKeysOnce(
                  wallet,
                  String(data.get('password')),
                  () => true,
                  getKeyFile(data),
                )
                removeWallet(wallet)
                reload()
                close()
              } catch (err) {
                setError(message(err))
              } finally {
                setBusy(false)
              }
            }}
          >
            <fieldset disabled={busy}>
              <Password />
              {wallet.kem && <KeyPicker />}
              <label className="consent">
                <input type="checkbox" required />I have my backup or accept losing this wallet.
              </label>
              <ErrorText error={error} />
              <button className="danger">
                {busy ? <Spinner /> : <Trash2 size={16} />}Remove from browser
              </button>
            </fieldset>
          </form>
        </>
      )
    } else {
      const details = mode === 'details'
      title = details
        ? 'Receive test bitcoin'
        : mode === 'created'
          ? 'Wallet created'
          : 'Wallet restored'
      body = (
        <>
          <div className="selected">
            <CheckCircle2 size={18} />
            <strong>{wallet.name}</strong>
            <span>Testnet4</span>
          </div>
          {details && (
            <div className="qr">
              <QRCodeSVG
                value={wallet.address}
                size={164}
                level="M"
                title="Testnet4 receive address"
              />
            </div>
          )}
          <Code label="Testnet4 address" text={wallet.address} />
          <Code label="ML-DSA-65 fingerprint" text={wallet.fingerprint} />
          {!details ? (
            <Note>
              Save your encrypted backup before clearing site data. Keep your password separately.
              It can’t be reset.
            </Note>
          ) : (
            <small>
              Share the fingerprint through a trusted channel so others can verify your off-chain
              proofs. Only send Testnet4 coins to this address.
            </small>
          )}
          {wallet.kem && (
            <small>ML-KEM-768 enabled. Keep your separate key file for recovery.</small>
          )}
          <Backup wallet={wallet} />
          {details ? (
            <button className="subtle" onClick={() => change({ mode: 'remove', wallet })}>
              <Trash2 size={15} />
              Remove wallet
            </button>
          ) : (
            <a href="#portfolio" className="primary" onClick={close}>
              Open portfolio
              <ArrowRight size={17} />
            </a>
          )}
        </>
      )
    }
  }
  return (
    <Modal close={close} busy={busy}>
      <h2 id="dialog-title">{title}</h2>
      {body}
    </Modal>
  )
}
