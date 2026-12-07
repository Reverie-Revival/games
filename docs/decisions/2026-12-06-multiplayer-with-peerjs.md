# Decision: multiplayer with PeerJS

**Date:** 2026-12-06 · **Status:** decided and live

## What we needed

Up to 4 people playing the same game on different devices (computers, iPads, phones), from the free GitHub Pages
site. Pages only serves files: it can't pass messages between devices, so something else has to introduce them.

## Options looked at

- **PeerJS** (chosen): an open-source library (MIT) for direct device-to-device connections. Its free public
  "matchmaker" only introduces devices; game messages then go directly between them. No account, no cost.
- **Supabase Realtime:** works from a static site, and its free plan can't charge. But it caps messages at 100 a
  second (counting each delivery) and 2 million a month, which is only about 7 to 14 hours of 4-player action
  game a month. Free projects also pause after a week of no use. Better suited to slow, turn-based games.
- **Passing connection codes by hand** (copy-paste or QR codes): no outside service at all, but too clunky for kids.

## Why PeerJS

Fast (direct connections on home Wi-Fi), free with no limits we'd reach, no account or billing, and simple to swap
later because all the connection code is in one file (`shared/multiplayer.js`).

## How we checked it

Before downloading, the PeerJS 1.5.5 source on GitHub was read line by line, along with the small libraries it
bundles. The downloaded file was then matched against npm's published fingerprint and the GitHub source. Full record:
`shared/vendor/peerjs/README.md`.

## Risks we accepted, and how we handle them

- **The free matchmaker is run by volunteers** with no uptime promise. If it goes away, point `shared/multiplayer.js`
  at another matchmaker (a self-hosted PeerJS server, or Supabase), about a one-line change.
- **PeerJS updates are slow** (last release June 2025). We keep a frozen copy and check for security news once or
  twice a year.
- **Anyone who knows a connection ID can try to connect.** Our code uses strong random room codes, makes the host
  let each person in, accepts only plain-text (JSON) messages, checks their size and rate, and refuses calls.
- **Players can see each other's internet addresses** (normal for direct connections). Fine within a family room.
