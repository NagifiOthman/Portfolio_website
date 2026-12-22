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

After a certificate renewal, some NSP applications could no longer open new connections to PostgreSQL. The best clue was the first word of the client's error: **`Received`** `fatal alert: decrypt_error`. The database had sent that error, so it was the one turning the client away.

At startup, each affected application made its own copy of its private key, in a `.der` file. The renewal replaced the certificate and the key, but not that copy. The application was presenting a new certificate while signing with the old key.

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

## Making the next occurrence a regression failure

We added a check to our certificate-renewal regression. After a renewal, it confirms that the application's certificate and private key still match, and that a new connection works.

The check isn't tied to this one application. Others that make their own copy of a key can use it too, and if one is left holding an old key, the regression fails.
