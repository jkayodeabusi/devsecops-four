# Trusted public keys (shared library resources)

`model-signing.pub` goes here: the public half of the key the training
pipeline uses to sign model weights (`model_signing sign key`).

Jenkinsfiles load it with `libraryResource('keys/model-signing.pub')`, so the
trusted key comes from the security team's pinned library release, not from
the application repository a developer can change.

Export it from your KMS, for example:

```bash
aws kms get-public-key --key-id alias/model-signing --query PublicKey --output text \
  | base64 -d | openssl pkey -pubin -inform DER -outform PEM > model-signing.pub
```
