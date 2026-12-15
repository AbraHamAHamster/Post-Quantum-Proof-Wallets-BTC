import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Info,
  LoaderCircle,
  Plus,
  Upload,
  WalletCards,
  X,
} from 'lucide-react'
import type { Open } from './Home'
import type { Wallet } from './vault'

export const short = (address: string) => address.slice(0, 9) + '…' + address.slice(-7)
export function money(sats: number, btc = false) {
  return btc ? (sats / 100000000).toFixed(8) + ' tBTC' : sats.toLocaleString('en-US') + ' sats'
}
export const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Action failed. Please try again.'
export function save(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export function Backup({ wallet }: { wallet: Wallet }) {
  return (
    <button
      className="secondary"
      onClick={() => save('lattice-' + wallet.address.slice(-10) + '.lattice', wallet)}
    >
      <Download size={17} />
      Encrypted backup
    </button>
  )
}
export function Spinner() {
  return <LoaderCircle size={17} className="spin" />
}
export function ErrorText({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : null
}
export function Note({ children }: { children: ReactNode }) {
  return (
    <div className="note">
      <Info size={16} />
      <span>{children}</span>
    </div>
  )
}
export function Code({ label, text }: { label: string; text: string }) {
  const [state, setState] = useState('')
  return (
    <div className="code-wrap">
      <span className="label">{label}</span>
      <div className="code">
        <code>{text}</code>
        <button
          type="button"
          className="icon"
          aria-label={'Copy ' + label}
          title={'Copy ' + label}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text)
              setState('Copied')
            } catch {
              setState('Select the text and copy it manually.')
            }
            setTimeout(() => setState(''), 2500)
          }}
        >
          {state === 'Copied' ? <Check size={16} /> : <Copy size={16} />}
        </button>
      </div>
      {state && <small role="status">{state}</small>}
    </div>
  )
}
export function Modal({
  children,
  close,
  busy = false,
}: {
  children: ReactNode
  close: () => void
  busy?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <button className="close icon" disabled={busy} aria-label="Close" onClick={close}>
        <X size={18} />
      </button>
      {children}
    </dialog>
  )
}
export function Password({
  label = 'Wallet password',
  name = 'password',
  fresh = false,
}: {
  label?: string
  name?: string
  fresh?: boolean
}) {
  const [show, toggle] = useState(false)
  return (
    <div>
      <label htmlFor={name}>{label}</label>
      <div className="input-icon">
        <input
          required
          minLength={12}
          maxLength={256}
          name={name}
          id={name}
          type={show ? 'text' : 'password'}
          autoComplete={fresh ? 'new-password' : 'current-password'}
          placeholder={
            name === 'confirm'
              ? 'Re-enter your password'
              : fresh
                ? 'At least 12 characters'
                : 'Enter your password'
          }
        />
        <button
          type="button"
          aria-label={(show ? 'Hide ' : 'Show ') + label.toLowerCase()}
          onClick={() => toggle(!show)}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  )
}
export function FilePicker({
  label,
  onChange,
  field = 'file',
}: {
  label: string
  onChange?: (file?: File) => void
  field?: string
}) {
  const [name, set] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const form = ref.current?.form
    const clear = () => set('')
    form?.addEventListener('reset', clear)
    return () => form?.removeEventListener('reset', clear)
  }, [])
  return (
    <label className="picker">
      <FileUp size={21} />
      <span>{name || label}</span>
      <input
        type="file"
        ref={ref}
        name={field}
        aria-label={label}
        accept="application/json,.json"
        required
        onChange={(e) => {
          set(e.target.files?.[0]?.name || '')
          onChange?.(e.target.files?.[0])
        }}
      />
    </label>
  )
}
export function KeyPicker() {
  return <FilePicker field="keyFile" label="Select ML-KEM-768 key file" />
}
export function getKeyFile(data: FormData) {
  const file = data.get('keyFile')
  return file instanceof File && file.size ? file : null
}
export async function readFile(data: FormData, limit: number) {
  const file = data.get('file')
  if (!(file instanceof File) || !file.size || file.size > limit)
    throw new Error('Choose a valid Lattice JSON file.')
  return file.text()
}
export function SelectWallet({
  wallets,
  wallet,
  choose,
  label = 'Wallet',
}: {
  wallets: Wallet[]
  wallet: Wallet
  choose: (w: Wallet) => void
  label?: string
}) {
  return (
    <label>
      {label}
      <select
        value={wallet.address}
        onChange={(e) => choose(wallets.find((w) => w.address === e.target.value)!)}
      >
        {wallets.map((w) => (
          <option key={w.address} value={w.address}>
            {w.name} · {short(w.address)}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Empty({ open }: { open: Open }) {
  return (
    <div className="empty panel">
      <WalletCards size={32} />
      <h2>No wallets yet</h2>
      <p>Create a Testnet4 wallet or import a Lattice backup.</p>
      <WalletButtons open={open} />
    </div>
  )
}
export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="page-heading">
      <h1>{title}</h1>
      {children}
    </div>
  )
}
export function WalletButtons({ open }: { open: Open }) {
  return (
    <div className="actions">
      <button className="primary" onClick={() => open('create')}>
        <Plus size={18} />
        Create wallet
      </button>
      <button className="secondary" onClick={() => open('import')}>
        <Upload size={16} />
        Import wallet
      </button>
    </div>
  )
}
