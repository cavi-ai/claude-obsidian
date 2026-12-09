# Companion Capture

An iOS share target for Reddit posts. Share from the Reddit app to **Companion Capture**;
the extension receives the original URL, reads the matching post from Reddit’s
anonymous feed, and saves Markdown without replies. It does not use browser
Web Clipper templates or Obsidian Share Locations.

The extension reuses its saved Obsidian vault bookmark and saves automatically.
It opens the iOS folder picker only when no vault has been saved. A failed
bookmark resolution or file operation keeps the saved selection for retry.
Companion’s Obsidian plugin exports the
configured inbox to `.companion-capture.json`; without that profile, the default
destination is `Clippings`.

Only the matching post entry is captured. Requests use an ephemeral session,
remain on Reddit domains, and have response-size and time limits. Existing notes
are never overwritten. A capture completes only after the saved bytes have been
read back. On failure, the share remains open with the original URL available
for retry; no empty note is created.

## Build

From the repository root:

```sh
bash native-ios/capture/build.sh
```

This builds the iOS Simulator app and embedded extension. For a device build,
set `COMPANION_DEVELOPMENT_TEAM` to a team with locally available signing
profiles and run the same command with `device`. The script does not request
provisioning updates.

`swift test --package-path native-ios/capture` checks URL and filesystem
boundaries. These checks do not establish that an iOS share works. The
`companion-capture` executable exercises the same network parser and file writer
against a real Reddit URL and a specified vault folder:

```sh
swift run --package-path native-ios/capture companion-capture REDDIT_URL VAULT_FOLDER
```

Physical acceptance requires sharing from the Reddit app using the saved vault
selection and inspecting the resulting note for the correct post and source URL.
