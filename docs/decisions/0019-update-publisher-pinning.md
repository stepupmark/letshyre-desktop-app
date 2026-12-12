# 0019: Pin Windows updates to the signing publisher

Date: 2026-12-12. Follows the crash, leak and security audit (H1, M6).

## What we chose

The release workflow refuses to build for Windows unless the `WIN_PUBLISHER_NAME` variable is
set, and passes it to electron-builder as `win.signtoolOptions.publisherName`. That name is
written into `app-update.yml`, and `scripts/check-release.ts` fails a release whose Windows
build has none. electron-updater then installs an update only when its Authenticode signature
names that publisher, so whoever can upload to the feed can no longer ship code on their own.

## What it costs

- `WIN_PUBLISHER_NAME` must equal the certificate's subject CN exactly. A typo ships a build
  whose updates all fail.
- Once a pinned build is installed, every later update must be signed with a certificate for
  the same name. Renewing is fine; changing the legal name means listing both names first.
- Installs from before the pin (1.4.x and unsigned 2.0 test builds) still take any update.
  They are pinned once they install the first signed release.

## Left for the owner

1. Add `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` as secrets and `WIN_PUBLISHER_NAME` as a
   variable (Settings, Secrets and variables, Actions). Never commit the certificate.
2. Move the feed off the personal `ShivajiVS/letshre-electron-app` repository: create an
   organisation repository with 2FA required and release rights for a few people, publish one
   signed release on the old feed whose `electron-builder.yml` `publish` block names the new
   repository, then change `FEED_REPO` in `release.yml` and the owner check in
   `check-release.ts` to match.
3. Protect the `v*` tags and the release workflow so only maintainers can start a release.

## Left for the backend

- Signed interview rules: the server signs the rules payload and the app verifies it with a
  public key compiled in. Needs a signature field the API does not have yet.
- Strikes, termination and remaining time decided on the server from the events and heartbeats
  it received, not from the client's counts.
- Rate limits on password reset: `sendCode` and `verifyCode` per email and per address. The
  app stops at five wrong codes per code, but that limit lives on the candidate's machine.
- Whether to pin the API's TLS certificate, given candidates behind corporate TLS inspection.
