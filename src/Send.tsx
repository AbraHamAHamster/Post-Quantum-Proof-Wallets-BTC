import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Download,
  LockKeyhole,
  RefreshCw,
  Send as SendIcon,
  ShieldCheck,
} from 'lucide-react'
import { broadcast, EXPLORER, planPayment, signPayment, validatePlan, type Plan } from './bitcoin'
import type { AccountProps } from './Portfolio'
import {
  Code,
  Empty,
  ErrorText,
  Note,
  PageTitle,
  Password,
  KeyPicker,
  getKeyFile,
  SelectWallet,
  Spinner,
  message,
  money,
  save,
} from './components'
import type { Wallet } from './vault'

type Signed = Awaited<ReturnType<typeof signPayment>>
export function Send(props: AccountProps & { wallet?: Wallet }) {
  return (
    <main className="wrap page">
      <PageTitle tag="Bitcoin Testnet4" title="Send bitcoin" />
      {props.wallet ? (
        <Payment {...props} wallet={props.wallet} key={props.wallet.address} />
      ) : (
        <Empty open={props.open} />
      )}
    </main>
  )
}
function Payment({
  wallets,
  wallet,
  balances,
  choose,
  refresh,
}: AccountProps & { wallet: Wallet }) {
  const [plan, review] = useState<Plan>()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [destination, setDestination] = useState('')
  const [amount, setAmount] = useState('')
  const [rate, setRate] = useState('2')
  const [sent, setSent] = useState<{ signed: Signed; accepted: boolean }>()
  const b = balances[wallet.address]
  const submit = async () => {
    setBusy('Checking funds…')
    setError('')
    try {
      const fresh = await refresh(wallet)
      const p = planPayment(
        wallet.address,
        destination.trim(),
        Number(amount),
        Number(rate),
        fresh.coins,
      )
      review(p)
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy('')
    }
  }
  const confirm = async (password: string, file: File | null) => {
    if (!plan || busy) return
    setError('')
    setBusy('Checking inputs…')
    try {
      await validatePlan(plan)
      setBusy('Signing locally…')
      const signed = await signPayment(wallet, password, plan, file)
      setBusy('Broadcasting…')
      try {
        await broadcast(signed)
        setSent({ signed, accepted: true })
      } catch (err) {
        setSent({ signed, accepted: false })
        setError(message(err))
      }
      void refresh(wallet).catch(() => {})
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy('')
    }
  }
  return (
    <div className="columns">
      <div className="panel form-panel">
        {sent ? (
          <div className="stack">
            <h2>{sent.accepted ? 'Broadcast accepted' : 'Check broadcast status'}</h2>
            {sent.accepted ? (
              <p>
                <CheckCircle2 size={17} /> Awaiting Testnet4 confirmation.
              </p>
            ) : (
              <ErrorText error={error} />
            )}
            <Code label="Transaction ID" text={sent.signed.txid} />
            <a
              href={EXPLORER + '/tx/' + sent.signed.txid}
              target="_blank"
              rel="noreferrer"
              className="secondary"
            >
              View transaction
              <ArrowUpRight size={17} />
            </a>
            <Note>
              Download your proof before leaving. It includes the full signed transaction. Anyone
              with the file can broadcast it.
            </Note>
            <button
              className="primary"
              onClick={() => save('lattice-transaction-' + sent.signed.txid, sent.signed.proof)}
            >
              <Download size={17} />
              Download ML-DSA proof
            </button>
            <a href="#portfolio" className="subtle">
              Back to portfolio
              <ArrowRight size={16} />
            </a>
          </div>
        ) : plan ? (
          <form
            key="review"
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              const pw = String(data.get('password'))
              e.currentTarget.reset()
              void confirm(pw, getKeyFile(data))
            }}
          >
            <h2>Review transaction</h2>
            <Code label="From" text={plan.from} />
            <Code label="Recipient" text={plan.to} />
            <dl>
              <dt>Recipient gets</dt>
              <dd>{money(plan.amount)}</dd>
              <dt>Network fee</dt>
              <dd>{money(plan.fee)}</dd>
              <dt>Total leaving wallet</dt>
              <dd>{money(plan.amount + plan.fee)}</dd>
              <dt>Change to this wallet</dt>
              <dd>{money(plan.change)}</dd>
            </dl>
            {!plan.change && (
              <small>
                No change output. The fee includes any remainder below 294 sats after the estimated
                base fee.
              </small>
            )}
            <fieldset disabled={!!busy}>
              <Password />
              {wallet.kem && <KeyPicker />}
              <Note>
                Confirming sends this signed transaction to mempool.space for broadcast on Testnet4.
                A broadcast cannot be undone here.
              </Note>
              <ErrorText error={error} />
              <button className="primary">
                {busy ? <Spinner /> : <SendIcon size={16} />}
                {busy || 'Sign and broadcast'}
              </button>
              <button
                type="button"
                className="subtle"
                onClick={() => {
                  review(undefined)
                  setError('')
                }}
              >
                Edit transaction
              </button>
            </fieldset>
          </form>
        ) : (
          <form
            key="prepare"
            onSubmit={(e) => {
              e.preventDefault()
              void submit()
            }}
          >
            <h2>Transaction details</h2>
            <fieldset disabled={!!busy}>
              <SelectWallet wallets={wallets} wallet={wallet} choose={choose} label="Send from" />
              <div className="available">
                <small>{b ? money(b.confirmed) + ' confirmed' : 'Balance unchecked'}</small>
                <button
                  type="button"
                  onClick={async () => {
                    setError('')
                    setBusy('Refreshing…')
                    try {
                      await refresh(wallet)
                    } catch (err) {
                      setError(message(err))
                    } finally {
                      setBusy('')
                    }
                  }}
                >
                  <RefreshCw size={14} />
                  Check balance
                </button>
              </div>
              <label>
                Recipient address
                <input
                  value={destination}
                  required
                  onChange={(e) => setDestination(e.target.value)}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder="tb1q… or tb1p…"
                  maxLength={90}
                />
              </label>
              <div className="split">
                <label>
                  Amount (sats)
                  <input
                    required
                    type="number"
                    inputMode="numeric"
                    min={546}
                    step={1}
                    placeholder="Min. 546"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label>
                  Fee rate (sat/vB)
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={50}
                    required
                    step={1}
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                  />
                </label>
              </div>
              <small>
                Checking or reviewing shares your public sending address with mempool.space. The fee
                rate is set manually.
              </small>
              <ErrorText error={error} />
              <button className="primary">
                {busy ? <Spinner /> : null}
                {busy || 'Review transaction'}
                {!busy && <ArrowRight size={18} />}
              </button>
            </fieldset>
          </form>
        )}
      </div>
      <aside className="panel stack">
        <h2>What gets signed</h2>
        <div className="detail">
          <LockKeyhole />
          <div>
            <h3>Bitcoin transaction</h3>
            <p>
              Your browser signs a standard SegWit payment with secp256k1. Bitcoin only enforces
              this signature.
            </p>
          </div>
        </div>
        <div className="detail">
          <ShieldCheck />
          <div>
            <h3>Off-chain proof</h3>
            <p>
              ML-DSA-65 signs the same transaction locally. Share the proof with someone who already
              knows your signing fingerprint.
            </p>
          </div>
        </div>
        <Note>
          Test coins only. Confirm that the recipient uses Testnet4. This address format is shared
          across test networks.
        </Note>
      </aside>
    </div>
  )
}
