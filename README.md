# Lattice

A Bitcoin Testnet4 wallet with an interactive 3D coin, encrypted local wallets, optional ML-KEM-768 key files, and independently verifiable ML-DSA-65 signatures.

**Experimental software. Use test coins only.** Bitcoin still authorizes these payments with secp256k1. The post-quantum features protect local key material and sign off-chain proofs. They cannot prevent a quantum attack on Bitcoin spending keys. See [Security and limitations](SECURITY.md).

![Lattice Bitcoin wallet generator on desktop](docs/generator.png)

[View the phone layout](docs/generator-mobile.png)

## Import into Lovable

This is the editable Lattice source for Lovable, based on commit e8e702c. The project runs entirely in the browser. It has no database, login service, user records, environment secrets or server-side wallet endpoints to migrate. The local preview server only serves static files.

1. In Lovable, use **+ → Import project to Lovable → Upload code** and select the source ZIP.
2. Keep the project on Bitcoin Testnet4. Keep wallet creation, password handling, backup recovery, transaction signing and proof verification in the browser. Never transmit private keys, passwords, secret key files or backup files to a server.
3. Preserve the Generator, Portfolio, Send and Security views, the interactive coin, the charcoal theme and the orange accent. The two screenshots above show the intended layout.
4. Use temporary test data to check the migrated build. A fresh project origin starts with empty browser storage. The optional ML-KEM key file protects local secrets and ML-DSA proofs are verified off-chain. Bitcoin still uses its standard transaction signatures.

The source export excludes the prebuilt standalone HTML archive. Run `npm run build:standalone` before the browser suite to recreate its test fixture.

## Try it locally

Use Node.js 24 and npm. No account, API token, extension or external wallet is required.

```sh
git clone --branch lovable-import https://github.com/AbraHamAHamster/Post-Quantum-Proof-Wallets-BTC.git
cd Post-Quantum-Proof-Wallets-BTC
npm ci
npm run build
npm start
```

Open [the local app](http://127.0.0.1:3000/). Use HTTPS when serving on a non-loopback origin. Changing the browser profile, port, protocol or domain creates a separate storage context.

For development, use `npm run dev`. The production preview in `scripts/serve.mjs` serves only the compiled files, with a restrictive content security policy. It defaults to loopback. Set `HOST` and `PORT` when running behind a trusted HTTPS proxy.

## Create and recover a wallet

1. On **Generator**, name your wallet and choose a unique password of at least 12 characters. Prefer a long, randomly generated passphrase.
2. For an additional secret, enable **Post-quantum key file**. Download the file and select it again to confirm that you have it. Move it to protected storage separate from the encrypted backup. The file contains a secret seed.
3. Select **Create wallet** and download the **Encrypted backup**. Keep the password, backup and any key file safe. Lattice has no password reset or cloud recovery.
4. Test recovery in a separate browser profile using **Import wallet**. Supply the encrypted JSON backup, password and the separate key file if enabled. Compare the recovered address and fingerprint with your original records.

Only encrypted Lattice backups are supported. Never paste a mainnet key or recovery phrase into this app. The demo has no wallet server. Clearing site data removes local access, and private windows may discard data when closed.

## Use the app

| View | Actions |
| --- | --- |
| Generator | Create or import a wallet. Drag the coin or focus it and use the arrow keys. Double-click or press Home to reset. |
| Portfolio | Review saved wallets and their protection settings, fetch confirmed and pending balances, and open **Receive** to copy an address, show its QR code, download another encrypted backup or remove a local wallet. |
| Send | Enter a Testnet4 address, amount in sats and a manual fee rate. Review the exact amount, change and fee before entering your password and choosing **Sign and broadcast**. |
| Security | Sign a public message, download a proof or verify another person's proof against an independently shared ML-DSA fingerprint. |
| Settings | Choose sats or tBTC, hide portfolio balances and disable the floating animation. |

Balance lookups use [mempool.space Testnet4](https://mempool.space/testnet4). A dash means a balance is unknown or unavailable. Refreshing the portfolio shares your public addresses with that provider. Review and broadcast also use its API.

### Try a post-quantum signature without coins

1. Open **Security → Sign message**, select your wallet and copy the fingerprint.
2. Enter a non-sensitive message, unlock the wallet and download the signed proof.
3. Under **Verify proof**, select that JSON file and enter the original fingerprint. The check runs locally.
4. Change one character in the message inside a copy of the file. Verification should now fail.

The same verifier reads transaction proofs. Download them from the result screen before navigating away. A valid signature authenticates a statement by the specified ML-DSA key. Independently confirm any payment on Testnet4.

## Build and test

```sh
npm test
npm run build
npm run build:standalone
npx playwright install chromium
npm run test:e2e
npm audit
```

If Chromium is installed already, set `CHROMIUM_PATH` to its executable instead of installing a browser. The browser suite starts a local server on port 4175. It creates ephemeral wallets, checks recovery, signs test data, and intercepts the transaction API. It never spends coins. The server used for the tests reads the most recent `dist/` build.

To regenerate the WebGL first frame and this README screenshot, run `node scripts/capture.mjs` while the built app is running on port 3000. Rebuild after changing the captured asset.

## Source map

| File | Responsibility |
| --- | --- |
| [vault.ts](src/vault.ts) | Key generation, optional ML-KEM, authenticated backup format, scoped decryption, and ML-DSA proofs |
| [bitcoin.ts](src/bitcoin.ts) | Testnet APIs, address checks, coin selection, fee estimation, funding transaction checks, signing and broadcast |
| [storage.ts](src/storage.ts) | Browser persistence and duplicate handling |
| [main.tsx](src/main.tsx), [Dialogs.tsx](src/Dialogs.tsx), [WalletForm.tsx](src/WalletForm.tsx), [components.tsx](src/components.tsx) | Navigation, wallet forms, preferences, backups and QR display |
| [Portfolio.tsx](src/Portfolio.tsx), [Send.tsx](src/Send.tsx), [Security.tsx](src/Security.tsx) | Portfolio, transaction review and proof workflows |
| [Home.tsx](src/Home.tsx), [Artwork.tsx](src/Artwork.tsx), [coin.ts](src/coin.ts) | Responsive generator, procedural geometry, custom shaders, dial artwork and keyboard controls |
| [tests](tests) | Node cryptography and transaction tests plus Playwright browser workflows |

Built with React, TypeScript, Vite, Three.js, Web Crypto, hash-wasm, the noble and scure libraries, qrcode.react and Lucide. The app bundles its fonts locally. See the [commit history](https://github.com/AbraHamAHamster/Post-Quantum-Proof-Wallets-BTC/commits/main/) for implementation details.
