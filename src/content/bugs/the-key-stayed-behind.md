---
title: The certificate renewed. The key stayed behind.
deck: Bug Graveyard / NSP test platform / PostgreSQL / TLS 1.3
description: A certificate renewal that left a stale private key behind, and the TLS 1.3 handshake step where PostgreSQL caught it.
causeOfDeath: Stale private key.
symptoms: New PostgreSQL connections failed after certificate renewal.
resurrection: Restarting the pod.
status: Fixed and covered by regression tests.
order: 1
---

The most useful clue was a word in the client log: **`received`**. After a certificate renewal, some NSP applications could no longer open new connections to PostgreSQL. The Java client reported:

```text
Received fatal alert: decrypt_error
```

I was looking at an error on the client, but the other end of the connection had sent it. What had PostgreSQL just tried to verify?

## One private key, two files

The affected applications ran in Kubernetes and used mutual TLS (mTLS). That meant the database had to verify the application's identity, just as the application had to verify the database's.

At startup, the application took the private key from a mounted Kubernetes Secret and converted it from PEM into a binary PKCS#8 DER file for the PostgreSQL JDBC driver. The conversion didn't create a different key. It gave the driver a copy of the same key in the format it expected.

That distinction mattered when cert-manager renewed the certificate **and rotated the key pair**. Kubernetes updated the mounted certificate and private key. The `.der` file, however, was an output of the startup script, outside the files Kubernetes was updating. The running application now had a perfectly valid new certificate and a perfectly readable old private key.

That explained why the problem only affected some clients. It also explained how a restart could hide it: startup would run the conversion again, this time using the new key.

## Following the handshake

I walked through the TLS 1.3 messages in order. I wanted to find the first step where the database could tell that those two files no longer belonged together.

![PostgreSQL mutual TLS 1.3 handshake. The client sends its renewed certificate, then signs CertificateVerify using the stale DER key. PostgreSQL rejects that signature and sends fatal decrypt_error back to the client.](/diagrams/nsp-stale-der-tls13.svg)

1. **Could they agree on a secure connection?** The client and server exchanged `ClientHello` and `ServerHello`. They negotiated the protocol and established handshake keys. The private key in the DER file wasn't the ephemeral key used for that exchange.
2. **Whose identity was being checked?** PostgreSQL sent a `CertificateRequest`, asking the client to authenticate. It also sent its own certificate, `CertificateVerify`, and `Finished`. The client got through the server's proof of identity. I needed to look at the proof going the other way.
3. **What did the client actually prove?** It sent its renewed certificate, which contained the new public key. Then it signed the handshake transcript, with the TLS 1.3 client context, using the old private key from the DER file. The signature went into the **client's `CertificateVerify`** message. The private key itself never crossed the network.
4. **Who rejected what?** PostgreSQL checked that signature using the public key from the certificate it had just received. The keys didn't match. PostgreSQL stopped the handshake and sent the fatal `decrypt_error` alert back to the application. Despite the name, this was a signature verification failure. We hadn't reached a SQL query.

The same message name appears twice in the diagram. That was the detail that made it click for me. The server's `CertificateVerify` had worked. The client's was the one that failed.

## Proving it and fixing it

I used OpenSSL to compare the RSA modulus from the live PEM certificate's public key with the modulus from the private key the driver was actually using. For these RSA credentials, the two values had to match. They didn't. Checking the two fresh files in the Kubernetes Secret alone would have missed the bug entirely.

With illustrative file names, the comparison looks like this:

```sh
# Public key in the renewed certificate
openssl x509 -in tls.crt -noout -modulus | openssl sha256

# Private key the driver actually reads (PKCS#8 DER, decoded to PEM to inspect)
openssl pkey -inform DER -in client.key.der -out client.key.pem
openssl rsa -in client.key.pem -noout -modulus | openssl sha256
```

We changed the affected applications so the conversion ran again when the mounted private key changed, not just when the container started. Once the DER file had been regenerated, the client could sign with the matching key and PostgreSQL could verify the signature on a fresh connection.

## Making the next occurrence a regression failure

Fixing one application still left a question: how would we catch the next service that made its own startup copy? I helped extend the NSP test platform's certificate-renewal regression with two reusable checks.

- **Check the files the application actually uses.** After rotation, allow time for the mounted files and derived copy to update. Read the live PEM certificate, decode the application's PKCS#8 DER private key into PEM for inspection, and compare their RSA moduli. If they still differ, report `MODULUS_MISMATCH` against the affected workload. Converting the file changes its representation; it doesn't repair a mismatch.
- **Prove a new connection works.** For PostgreSQL clients, start a fresh PostgreSQL TLS negotiation from the application environment using the renewed certificate and the key from that DER file. Verify the server and require the mutual TLS handshake to complete. An existing pooled connection could stay healthy without ever presenting the new certificate.

That gave us a check other applications using the same key-conversion pattern could opt into, plus a real connection test for PostgreSQL clients. It also changed the question I ask when testing certificate renewal. Instead of stopping at "Did the Secret change?", I now ask, **"Can the running application prove its identity on the very next connection?"**
