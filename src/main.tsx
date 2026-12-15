import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Home, Header, Footer, nav, type Page } from './Home'
import { Dialogs, type DialogType, type Preferences } from './Dialogs'
import { Portfolio } from './Portfolio'
import { Send } from './Send'
import { Security } from './Security'
import { readWallets } from './storage'
import { fetchBalance, type Balance } from './bitcoin'
import type { Wallet } from './vault'
import './style.css'
import './panels.css'

function pageFromHash(): Page {
  return nav.find(([id]) => id === location.hash.slice(1))?.[0] ?? 'generator'
}
const optionsKey = 'lattice.preferences'
function prefs(): Preferences {
  try {
    const p = JSON.parse(localStorage.getItem(optionsKey) ?? '{}')
    return { btc: p.btc === true, hide: p.hide === true, motion: p.motion !== false }
  } catch {
    return { btc: false, hide: false, motion: true }
  }
}
function App() {
  const [page, setPage] = useState(pageFromHash)
  const [dialog, open] = useState<DialogType | null>(null)
  const [{ wallets, damaged }, setWallets] = useState(readWallets)
  const [address, setAddress] = useState('')
  const [balances, setBalances] = useState<Record<string, Balance>>({})
  const [preferences, setPreferences] = useState(prefs)
  const wallet = wallets.find((w) => w.address === address) ?? wallets[0]
  function reload() {
    const next = readWallets()
    setWallets(next)
    setBalances((prev) =>
      Object.fromEntries(
        Object.entries(prev).filter(([id]) => next.wallets.some((w) => w.address === id)),
      ),
    )
  }
  const update = (p: Preferences) => {
    setPreferences(p)
    try {
      localStorage.setItem(optionsKey, JSON.stringify(p))
    } catch {
      /* Preferences can remain in memory. */
    }
  }
  useEffect(() => {
    const navigate = () => {
      setPage(pageFromHash())
      open(null)
      window.scrollTo(0, 0)
    }
    addEventListener('hashchange', navigate)
    addEventListener('storage', reload)
    return () => {
      removeEventListener('hashchange', navigate)
      removeEventListener('storage', reload)
    }
  }, [])
  const refresh = async (w: Wallet) => {
    try {
      const b = await fetchBalance(w.address)
      setBalances((prev) => ({ ...prev, [w.address]: b }))
      return b
    } catch (e) {
      setBalances((prev) => {
        const copy = { ...prev }
        delete copy[w.address]
        return copy
      })
      throw e
    }
  }
  const props = {
    open,
    balances,
    refresh,
    wallets,
    wallet,
    choose: (w: Wallet) => setAddress(w.address),
  }
  return (
    <div className={'app' + (!preferences.motion ? ' still' : '')}>
      <Header open={open} page={page} />
      {damaged && (
        <div role="alert" className="wrap error">
          Some browser data could not be read. Check storage access or recover from your encrypted
          backup.
        </div>
      )}
      {page === 'generator' ? (
        <Home open={open} count={wallets.length} reload={reload} />
      ) : page === 'portfolio' ? (
        <Portfolio {...props} preferences={preferences} update={update} />
      ) : page === 'send' ? (
        <Send {...props} />
      ) : (
        <Security {...props} />
      )}
      <Footer />
      {dialog !== null && (
        <Dialogs
          key={typeof dialog === 'object' ? dialog.mode : dialog}
          dialog={dialog}
          change={open}
          count={wallets.length}
          reload={reload}
          preferences={preferences}
          update={update}
        />
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
