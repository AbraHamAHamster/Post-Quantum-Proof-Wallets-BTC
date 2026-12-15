import { useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  Lock,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Sculpture } from './Artwork'
import { layers } from './Home'
import {
  Backup,
  Code,
  ErrorText,
  FilePicker,
  Modal,
  Note,
  Password,
  KeyPicker,
  getKeyFile,
  Spinner,
  message,
  readFile,
  save,
} from './components'
import {
  newKeyFile,
  parseWallet,
  createWallet,
  restoreWallet,
  useKeysOnce,
  type Wallet,
} from './vault'
import { removeWallet, storeWallet } from './storage'
import { EXPLORER } from './bitcoin'

export type Preferences = { btc: boolean; hide: boolean; motion: boolean }
export type DialogType =
  | 'create'
  | 'import'
  | 'settings'
  | 'network'
  | number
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
  const [requiresKey, setRequiresKey] = useState(false)
  const close = () => change(null)
  let title: string, body: ReactNode
  if (dialog === 'create' || dialog === 'import') {
    const fresh = dialog === 'create'
    title = fresh ? 'Create wallet' : 'Import wallet'
    body = (
      <>
        <p>
          {fresh
            ? 'Generate a Testnet4 address and a separate ML-DSA-65 signing key in this browser.'
            : 'Restore both keys from an encrypted Lattice backup. Other wallets and seed phrases are unsupported.'}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            const password = String(data.get('password'))
            setError('')
            setBusy(true)
            try {
              if (fresh && password !== data.get('confirm'))
                throw new Error('Passwords do not match.')
              const keyFile = getKeyFile(data)
              if (requiresKey && !keyFile) throw new Error('Select your ML-KEM-768 key file.')
              const wallet = fresh
                ? await createWallet(
                    String(data.get('wallet')),
                    password,
                    requiresKey ? keyFile : null,
                  )
                : await restoreWallet(await readFile(data, 4096), password, keyFile)
              storeWallet(wallet)
              reload()
              change({ mode: fresh ? 'created' : 'restored', wallet })
            } catch (err) {
              setError(message(err))
            } finally {
              setBusy(false)
            }
          }}
        >
          <fieldset disabled={busy}>
            {fresh ? (
              <label>
                Wallet name
                <input
                  name="wallet"
                  autoComplete="off"
                  required
                  maxLength={40}
                  defaultValue={'Wallet ' + (count + 1)}
                />
              </label>
            ) : (
              <FilePicker
                label="Select encrypted backup"
                onChange={async (file) => {
                  setError('')
                  setRequiresKey(false)
                  if (!file) return
                  try {
                    if (file.size > 4096) throw new Error('Select a Lattice backup file.')
                    setRequiresKey(!!parseWallet(await file.text()).kem)
                  } catch (err) {
                    setError(message(err))
                  }
                }}
              />
            )}
            <Password fresh={fresh} />
            {fresh && <Password fresh name="confirm" label="Confirm password" />}
            {fresh && (
              <label className="consent">
                <input
                  type="checkbox"
                  checked={requiresKey}
                  onChange={(e) => setRequiresKey(e.target.checked)}
                />
                Require an ML-KEM-768 key file
              </label>
            )}
            {requiresKey && (
              <>
                <small>
                  {fresh
                    ? 'Download a new secret file, then select it below to confirm you have it. '
                    : ''}
                  Keep this file separate from the backup. You need it and your password to recover
                  or sign. Lost files cannot be replaced.
                </small>
                {fresh && (
                  <button
                    className="secondary"
                    type="button"
                    onClick={() =>
                      save('lattice-' + crypto.randomUUID().slice(0, 8) + '.key', newKeyFile())
                    }
                  >
                    Download new key file
                  </button>
                )}
                <KeyPicker />
              </>
            )}
            <Note>
              {fresh
                ? 'Save a backup and your password separately. There is no password reset. '
                : ''}
              Test coins only. Bitcoin spending still uses standard signatures.
            </Note>
            <ErrorText error={error} />
            <button className="primary">
              {busy ? <Spinner /> : <Lock size={17} />}
              {busy ? 'Processing…' : title}
            </button>
          </fieldset>
        </form>
      </>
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
        <p>Display preferences for this browser.</p>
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
            type="checkbox"
            checked={preferences.hide}
            onChange={() => update({ ...preferences, hide: !preferences.hide })}
          />
        </label>
        <label className="switch">
          Floating coin animation
          <input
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
  } else if (typeof dialog === 'number') {
    title = layers[dialog].title
    body = (
      <>
        <div className="layer">
          <Sculpture kind={dialog} />
          <h3>{layers[dialog].label}</h3>
        </div>
        <p>{layers[dialog].description}</p>
        <a className="secondary" href="#security" onClick={close}>
          Explore security
          <ArrowRight size={16} />
        </a>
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
              Download an encrypted backup now. Clearing this browser or changing sites removes
              access. Keep your password somewhere separate.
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
      <div className="eyebrow">
        <ShieldCheck size={16} />
        Lattice · Testnet4
      </div>
      <h2 id="dialog-title">{title}</h2>
      {body}
    </Modal>
  )
}
