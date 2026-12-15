import { useState } from 'react'
import { ArrowUpRight, CheckCircle2, Download, PenLine, ShieldCheck } from 'lucide-react'
import { layers, repo, type Open } from './Home'
import { Sculpture } from './Artwork'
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

type Props = { wallets: Wallet[]; wallet?: Wallet; choose: (w: Wallet) => void; open: Open }
export function Security(props: Props) {
  const [verify, set] = useState(!props.wallet)
  return (
    <main className="wrap page">
      <PageTitle title="Security" tag="How it works">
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
        <div className="stack">
          <h2>Where protection applies</h2>
          <p>
            Bitcoin Testnet4 spending uses standard secp256k1 signatures. A quantum attacker who
            could break that system could bypass the local signing layer. Never use this prototype
            for real funds.
          </p>
          <Note>
            For extra protection, select “Require an ML-KEM-768 key file” during creation. Its
            shared secret contributes to the key that encrypts both private identities. Store the
            file separately from your backup.
          </Note>
          {layers.map((l, i) => (
            <div key={l.title} className="article">
              <Sculpture kind={i} />
              <div>
                <h3>{l.title}</h3>
                <p>{l.description}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="panel form-panel">
          <h2>Signature lab</h2>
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
          Verify a message or transaction proof on this device. Get the sender’s ML-DSA fingerprint
          separately, through a channel you trust.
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
