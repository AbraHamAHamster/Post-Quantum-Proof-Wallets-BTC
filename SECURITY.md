# Security and limitations

**Research prototype for Bitcoin Testnet4 only.** Lattice has not been independently audited. It is unsuitable for mainnet, custody or production financial use. Do not use real funds or existing private keys.

## Which guarantees come from which layer?

| Layer | What it does | What it does not cover |
| --- | --- | --- |
| Bitcoin | Testnet4 nodes validate ordinary P2WPKH spends using ECDSA over secp256k1. | Bitcoin does not require the local key file or an ML-DSA signature. A sufficiently capable quantum attacker could bypass the wallet. |
| Encrypted record | AES-256-GCM authenticates the encrypted key material and the record header at unlock time. Argon2id raises the cost of password guessing. | Weak passwords, stolen credentials, replacement of an entire wallet record and compromised devices remain risks. |
| Optional key file | ML-KEM-768 contributes a separate secret to key derivation. Recovery and signing require the matching file and password. | Storing both files together erodes the benefit of separation. Losing the secret file prevents recovery. |
| Off-chain proof | ML-DSA-65 verifies a message or signed transaction against a previously trusted signing fingerprint. | This alone cannot establish the holder's identity, Bitcoin ownership, broadcast, acceptance, finality or confirmation. |

Address hashing delays public-key disclosure until spending. A spend reveals the Bitcoin public key. This prototype uses one address per wallet, including for change. Address reuse links activity and can extend exposure. Testnet4, signet and other test chains share address formats, so confirm the network independently.

## Local wallet format

The version tag is `lattice-testnet4-v1`. Key generation uses the browser cryptographic random generator and validation from the noble libraries. The encrypted payload contains two independent 32-byte values, a secp256k1 secret scalar and an ML-DSA-65 seed. The latter deterministically regenerates the off-chain key pair. No Bitcoin private key is exported in plaintext by the UI.

* Each wallet uses a random 16-byte salt, a random 12-byte AES-GCM nonce and a 128-bit authentication tag.
* The password is UTF-8 encoded exactly as entered. Argon2id uses 65,536 KiB, three passes, one lane and a 32-byte output used as a non-extractable Web Crypto AES key.
* Optional key files contain a base64-encoded 64-byte ML-KEM-768 seed. Treat this file as a secret. During creation Lattice encapsulates to the derived public key and saves the 1,088-byte ciphertext with the wallet. During unlock the same file decapsulates that ciphertext. The 32-byte shared secret enters Argon2id through its secret parameter. This composition is experimental.
* The authenticated data is a UTF-8 JSON array of the format, name, creation timestamp, Testnet4 address, ML-DSA fingerprint, salt, nonce and optional KEM ciphertext. Binary fields use base64, except for the lowercase hexadecimal fingerprint. The encrypted box contains the ciphertext and GCM tag.
* The public fields, including the name and address, are visible in local storage and backup files. A record's authenticity is checked on decryption. After decryption Lattice derives and compares both public identities. Verify the receive address and fingerprint against a trusted record before sharing them.

Lattice holds no persistent unlocked session. It overwrites key buffers it controls after operations where practical. Browser memory, strings, WebAssembly, downloaded files, clipboard history and garbage collection do not offer guaranteed erasure. Malicious scripts, browser extensions, a replaced build, malware or a compromised host could read secrets while they are in use. Review the code and dependencies and use an isolated origin and trusted browser.

## Transfer and network behavior

* No external request is required to create, import, sign a message or verify a proof after the app has loaded. There is no telemetry. External links open third-party sites.
* Portfolio refresh and send review use the mempool.space Testnet4 UTXO endpoint. The provider can associate addresses and requests with a device. It can omit or misreport balances, confirmations or spend status. Lattice does not run a full node or check proof of work.
* Only confirmed UTXOs are selected. The wallet uses largest-first selection with up to 50 inputs, an application minimum of 546 sats, a 1–50 sat/vB manual rate and a conservative native SegWit size estimate. It accepts lowercase native SegWit and Taproot test destinations. Small remainders below the 294-sat P2WPKH dust threshold can add to the fee. Review the actual fee before signing.
* After confirmation Lattice refreshes the selected outpoints, retrieves each parent transaction and checks the transaction ID, output value and script. It signs locally, finalizes the transaction, creates and verifies the off-chain proof, then submits only the Bitcoin transaction to the Testnet4 broadcast endpoint. The returned transaction ID must match. Timeouts can leave broadcast status uncertain. Check the explorer before retrying.
* A transaction proof contains the complete signed Bitcoin transaction. Anyone receiving it can relay it, even if the original broadcast failed. A message proof contains the message in clear text.

## Proof interoperability

Version 1 uses the FIPS 204 ML-DSA-65 interface with the UTF-8 context `Lattice/Testnet4/ML-DSA-65/v1`. Sign the UTF-8 bytes of `JSON.stringify([type, content])`. The type is `message` or `transaction`. Transaction content is the lowercase hex of the finalized transaction including witness data. Public keys and signatures use base64. The fingerprint is the lowercase hexadecimal SHA-256 digest of the raw public key.

Obtain the expected fingerprint independently from a trusted channel. An attacker who supplies both the proof and the expected fingerprint can substitute their own identity.

## References

* [FIPS 203, ML-KEM](https://doi.org/10.6028/NIST.FIPS.203) and [FIPS 204, ML-DSA](https://doi.org/10.6028/NIST.FIPS.204)
* [RFC 9106, Argon2](https://www.rfc-editor.org/rfc/rfc9106)
* [BIP 141, Segregated Witness](https://github.com/bitcoin/bips/blob/master/bip-0141.mediawiki) and [BIP 94, Testnet4](https://github.com/bitcoin/bips/blob/master/bip-0094.mediawiki)
* [BIP 360, proposed Pay-to-Merkle-Root](https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki) and [BIP 361, proposed post-quantum migration](https://github.com/bitcoin/bips/blob/master/bip-0361.mediawiki). Lattice does not depend on either proposal.

Never include passwords, wallet backups, secret key files or live signing material in issues, pull requests, screenshots or support requests.
