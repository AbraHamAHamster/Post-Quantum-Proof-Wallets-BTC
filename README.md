# Lattice

An experimental, browser-based Bitcoin **Testnet4** wallet with separate ML-DSA-65 signatures. Built for learning. Never use this software with real funds.

Lattice explores two different trust boundaries. Bitcoin nodes check standard secp256k1 signatures. Lattice can additionally sign a statement off-chain using a post-quantum key. A third party can verify that signature against a previously trusted fingerprint. No Bitcoin node requires that signature to spend an output.

## Development

Use Node 24, run `npm ci`, then `npm run dev`. This project pins its browser, cryptography and build dependencies in the lockfile. Run `npm test` and `npm run build` before publishing changes.

Keep wallet backups, test credentials and generated key material out of the repository.
