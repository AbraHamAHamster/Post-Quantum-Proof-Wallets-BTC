import { useState } from 'react'
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Download,
  PenLine,
  ShieldCheck,
} from 'lucide-react'
import { repo, type Open } from './Home'
import { makeProof, useKeysOnce, verifyProof, type Proof, type Wallet } from './vault'
import {
  Code,
  ErrorText,
  FilePicker,
  Note,
  PageTitle,
  Password,
  KeyPicker,
  getKeyFile,
  SelectWallet,
  Spinner,
  message,
  readFile,
  save,
  money,
} from './components'

const safeguards = [
  [
    'Post-quantum signatures',
    'ML-DSA-65 signs messages and transaction receipts with a separate key. Compare the signer’s fingerprint through a channel you trust before verifying a proof.',
  ],
  [
    'Optional key file',
    'Enable the post-quantum key file when creating a wallet. ML-KEM-768 adds a secret you need alongside your password to restore or sign. Store the file separately from your backup.',
  ],
  [
    'Local encryption',
    'AES-256-GCM encrypts the Bitcoin private key and signing seed together. When you unlock your wallet, Lattice also checks for changes to the stored name, address and fingerprint.',
  ],
  [
    'Password protection',
    'Argon2id uses a unique salt, three passes and 64 MiB of memory to derive an encryption key from your password. Choose a long, unique passphrase. It cannot be reset.',
  ],
]
type Props = { wallets: Wallet[]; wallet?: Wallet; choose: (w: Wallet) => void; open: Open }
export function Security(props: Props) {
  const [verify, set] = useState(!props.wallet)
  return (
    <main className="wrap page">
      <PageTitle title="Security">
        <a
          href={repo + '/blob/main/SECURITY.md'}
          target="_blank"
          rel="noreferrer"
          className="secondary"
        >
          Security notes
          <ArrowUpRight size={17} />
        </a>
      </PageTitle>
      <div className="columns security">
        <div className="panel form-panel">
          <h2>Off-chain signatures</h2>
          <div className="tabs">
            <button aria-pressed={!verify} onClick={() => set(false)}>
              Sign message
            </button>
            <button aria-pressed={verify} onClick={() => set(true)}>
              Verify proof
            </button>
          </div>
          {verify ? (
            <Verifier />
          ) : props.wallet ? (
            <Signer {...props} wallet={props.wallet} key={props.wallet.address} />
          ) : (
            <div className="stack">
              <p>
                Create a wallet to sign your first message. You can verify another person’s proof
                without creating one.
              </p>
              <button className="primary" onClick={() => props.open('create')}>
                Create wallet
              </button>
            </div>
          )}
        </div>
        <aside className="security-guide">
          <h2>Wallet protection</h2>
          <p>
            Bitcoin checks standard secp256k1 signatures. The post-quantum features protect local
            keys and off-chain proofs. They can’t stop a quantum attack on Bitcoin itself.
          </p>
          {safeguards.map(([title, description]) => (
            <details key={title}>
              <summary>
                {title}
                <ChevronDown size={17} />
              </summary>
              <p>{description}</p>
            </details>
          ))}
        </aside>
      </div>
    </main>
  )
}
function Signer({ wallets, wallet, choose }: Props & { wallet: Wallet }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [proof, setProof] = useState<Proof>()
  return (
    <form
      onChange={() => {
        setProof(undefined)
        setError('')
      }}
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        setProof(undefined)
        const data = new FormData(e.currentTarget)
        const pass = e.currentTarget.elements.namedItem('password') as HTMLInputElement
        pass.value = ''
        try {
          setProof(
            await useKeysOnce(
              wallet,
              String(data.get('password')),
              (keys) => makeProof(keys, 'message', String(data.get('text'))),
              getKeyFile(data),
            ),
          )
        } catch (err) {
          setError(message(err))
        } finally {
          setBusy(false)
        }
      }}
    >
      <fieldset disabled={busy}>
        <SelectWallet wallets={wallets} wallet={wallet} choose={choose} />
        <Code label="ML-DSA-65 fingerprint" text={wallet.fingerprint} />
        <label>
          Message
          <textarea
            required
            name="text"
            maxLength={2000}
            rows={3}
            placeholder="Enter a public message"
          />
        </label>
        {proof ? (
          <>
            <div className="valid">
              <CheckCircle2 size={17} />
              Signed and verified locally
            </div>
            <button
              type="button"
              className="primary"
              onClick={() => save('lattice-message-proof', proof)}
            >
              <Download size={17} />
              Download proof
            </button>
            <button className="subtle" type="button" onClick={() => setProof(undefined)}>
              Sign again
            </button>
          </>
        ) : (
          <>
            <Password />
            {wallet.kem && <KeyPicker />}
            <small>
              The proof includes your full message and public signing key. Keep secrets out of the
              message.
            </small>
            <ErrorText error={error} />
            <button className="primary">
              {busy ? <Spinner /> : <PenLine size={17} />}Sign message
            </button>
          </>
        )}
      </fieldset>
    </form>
  )
}
function Verifier() {
  const [error, setError] = useState('')
  const [result, setResult] = useState<ReturnType<typeof verifyProof>>()
  const [busy, setBusy] = useState(false)
  return (
    <form
      onChange={() => {
        setError('')
        setResult(undefined)
      }}
      onSubmit={async (e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        setError('')
        setResult(undefined)
        setBusy(true)
        try {
          setResult(
            verifyProof(await readFile(data, 64000), String(data.get('fp')).trim().toLowerCase()),
          )
        } catch (err) {
          setError(message(err))
        } finally {
          setBusy(false)
        }
      }}
    >
      <fieldset disabled={busy}>
        <p>
          Check a message or transaction proof against the sender’s fingerprint. Get the fingerprint
          separately from someone you trust.
        </p>
        <FilePicker label="Select proof file" />
        <label>
          Trusted fingerprint
          <input
            required
            name="fp"
            placeholder="64 hexadecimal characters"
            spellCheck={false}
            autoComplete="off"
            maxLength={68}
          />
        </label>
        <button className="primary">
          {busy ? <Spinner /> : <ShieldCheck size={17} />}Verify proof
        </button>
        <ErrorText error={error} />
        {result && (
          <>
            <div className="valid">
              <CheckCircle2 size={17} />
              Valid ML-DSA-65 signature
            </div>
            {'message' in result ? (
              <pre>{result.message}</pre>
            ) : (
              <>
                <Code label="Transaction ID" text={result.txid} />
                {result.outputs.map((out, i) => (
                  <Code
                    key={i}
                    label={'Output ' + (i + 1) + ' · ' + money(out.sats)}
                    text={out.address || 'Unknown script'}
                  />
                ))}
                <Note>
                  This verifies the off-chain signature only. It cannot establish ownership,
                  transaction validity or confirmation.
                </Note>
              </>
            )}
          </>
        )}
      </fieldset>
    </form>
  )
}
