import { useState, useRef, useEffect } from 'react'
import { ArrowRight, CircleHelp, Download } from 'lucide-react'
import {
  ErrorText,
  FilePicker,
  KeyPicker,
  Password,
  Spinner,
  getKeyFile,
  message,
  readFile,
  save,
} from './components'
import { newKeyFile, parseWallet, createWallet, restoreWallet, type Wallet } from './vault'
import { storeWallet } from './storage'

type Props = {
  fresh: boolean
  count: number
  busy: boolean
  setBusy: (b: boolean) => void
  onSuccess: (wallet: Wallet) => void
}
export function WalletForm({ fresh, count, busy, setBusy, onSuccess }: Props) {
  const [error, setError] = useState('')
  const [requiresKey, setRequiresKey] = useState(false)
  const [help, setHelp] = useState(false)
  const active = useRef(true)
  const selected = useRef<File | undefined>(undefined)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  return (
    <form
      className="wallet-form"
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        const data = new FormData(e.currentTarget)
        const password = String(data.get('password'))
        setError('')
        setBusy(true)
        try {
          if (fresh && password !== data.get('confirm')) throw new Error('Passwords do not match.')
          const keyFile = getKeyFile(data)
          if (requiresKey && !keyFile) throw new Error('Select your ML-KEM-768 key file.')
          const wallet = fresh
            ? await createWallet(String(data.get('wallet')), password, requiresKey ? keyFile : null)
            : await restoreWallet(await readFile(data, 4096), password, keyFile)
          if (!active.current) return
          storeWallet(wallet)
          onSuccess(wallet)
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
              selected.current = file
              setError('')
              setRequiresKey(false)
              if (!file) return
              try {
                if (file.size > 4096) throw new Error('Select a Lattice backup file.')
                const text = await file.text()
                if (selected.current === file) setRequiresKey(!!parseWallet(text).kem)
              } catch (err) {
                if (selected.current === file) setError(message(err))
              }
            }}
          />
        )}
        <Password label={fresh ? 'Password' : 'Wallet password'} fresh={fresh} />
        {fresh && <Password fresh name="confirm" label="Confirm password" />}
        {fresh && (
          <div className="option">
            <div className="option-line">
              <label htmlFor="kem">Post-quantum key file</label>
              <button
                type="button"
                aria-label="About post-quantum key files"
                aria-expanded={help}
                onClick={() => setHelp(!help)}
              >
                <CircleHelp size={15} />
              </button>
              <input
                type="checkbox"
                className="toggle"
                id="kem"
                aria-label="Require an ML-KEM-768 key file"
                checked={requiresKey}
                onChange={(e) => setRequiresKey(e.target.checked)}
              />
            </div>
            {help && (
              <small>
                ML-KEM-768 adds a second secret to local encryption. Bitcoin still uses standard
                signatures. You can’t reset the password or replace a lost key file.
              </small>
            )}
          </div>
        )}
        {requiresKey && (
          <div className="key-steps">
            <small>
              {fresh ? 'Download a new file and select it below. ' : ''}Keep the key file separate
              from your backup. You need it and your password to sign or restore.
            </small>
            {fresh && (
              <button
                className="secondary"
                type="button"
                onClick={() =>
                  save('lattice-' + crypto.randomUUID().slice(0, 8) + '.key', newKeyFile())
                }
              >
                <Download size={16} />
                Download new key file
              </button>
            )}
            <KeyPicker />
          </div>
        )}
        <ErrorText error={error} />
        <button className="primary">
          {busy ? (
            <>
              <Spinner />
              Processing…
            </>
          ) : (
            <>
              {fresh ? 'Create wallet' : 'Import wallet'}
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </fieldset>
    </form>
  )
}
