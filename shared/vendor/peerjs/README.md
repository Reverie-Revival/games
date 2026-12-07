# PeerJS 1.5.5 (our frozen copy)

This folder holds an unchanged copy of the PeerJS browser library. Our games use it to connect
devices to each other for Play Together.

**Do not edit `peerjs.min.js`.** Our own rules and improvements go in `shared/multiplayer.js`,
which wraps around it.

| | |
|---|---|
| What | `peerjs.min.js`, the browser build from the official npm package `peerjs@1.5.5` |
| Where from | https://registry.npmjs.org/peerjs/-/peerjs-1.5.5.tgz |
| Copied on | 2026-12-06 |
| npm fingerprint | `sha512-viMUCPDL6CSfOu0ZqVcFqbWRXNHIbv2lPqNbrBIjbFYrflebOjItJ4hPfhjnuUCstqciHVu9vVJ7jFqqKi/EuQ==` (matched) |
| SHA-256 of this file | `7604d8c31bec4f134b0d15c2d80b1d095ea18af005354f439f14291fcd7b4168` |
| Built from | GitHub `peers/peerjs` tag v1.5.5, commit `2d46054` |

## What was checked before copying

- The PeerJS source code on GitHub was read line by line, plus the small libraries it bundles:
  js-binarypack 2.1.0 and eventemitter3 4.0.7. For webrtc-adapter 9.0.1 and sdp 3.2.0, the main
  file and every camera or microphone part were read, and all files were searched for risky code.
- The npm package fingerprint matched npm's published one.
- All 36 source files listed in the package's source map are identical to GitHub. The only
  difference is the version number, which the build stamps in.
- The built file contacts only three places: `0.peerjs.com` (the free matchmaker), Google's STUN
  server, and the PeerJS TURN relay. It has no `eval`, no cookies or saved data, and doesn't touch
  the page. It only uses the camera or microphone if a game asks, and our games never do.
- No published security advisories for peerjs or any library it bundles (checked 2026-12-06).

## Licenses

PeerJS and the libraries bundled inside it are free to use, change and share. We keep their
notices next to the file, as the licenses require:

- `LICENSE-peerjs.txt` (MIT)
- `LICENSE-js-binarypack.txt` (MIT)
- `LICENSE-eventemitter3.txt` (MIT)
- `LICENSE-webrtc-adapter.txt` (BSD 3-Clause)
- `LICENSE-sdp.txt` (MIT)

## Updating

You don't need to update this copy. It's worth a quick check once or twice a year for security
news, and if multiplayer ever stops connecting after an iPad or browser update. To update, repeat
the checks above on the new version before replacing the file.
