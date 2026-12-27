# Permissions and privacy

Double Watch runs in your browser. The project has no developer-operated server, analytics, telemetry or advertising code. Twitch and the optional 7TV directory receive requests as described below.

## What the extension can access

The [manifest](extension/manifest.json) requests two permissions.

| Permission | What it is used for |
| --- | --- |
| `storage` | Saves your last two channel names, layout, divider positions, chat visibility and sizes, and the 7TV preference in browser-local extension storage. |
| `https://www.twitch.tv/*` | Reads the active Twitch tab URL when you open the popup, fetches public channel preview metadata for avatars and lets the viewer run on a dedicated Twitch page. |

The host permission covers www.twitch.tv. The [content script](extension/viewer.js) is registered for the dedicated Browse address with the query `?double-watch=1`. The viewer only starts for a top-level page with a valid pair, for example `https://www.twitch.tv/directory?double-watch=1#first/second`. On that page it stops the original Browse page from loading and builds the viewer. This provides the HTTPS parent required for [Twitch embeds](https://dev.twitch.tv/docs/embed/). The [URL validation](extension/channels.js) and [launcher](extension/popup.js) are readable source files.

The extension requests no browsing history, microphone, camera, cookie, tab capture or all-sites permission. It does not collect Twitch credentials or type in chat. You interact directly with the Twitch players and embedded chats.

## Network requests

- **Twitch playback.** The viewer connects to `www.twitch.tv` and creates two `player.twitch.tv` frames. Opening chat creates a Twitch chat frame for that channel. These are Twitch pages and can use your Twitch session, cookies and additional services under [Twitch's privacy notice](https://www.twitch.tv/p/en/legal/privacy-notice/). The channel names also appear in the viewer URL, browser history and any bookmarks you create.
- **Audio.** The [audio adapter](extension/audio.js) exchanges volume and mute messages with the two player frames. It checks the source window and exact Twitch player origin before applying updates. It does not record, capture or send audio. Twitch may change the messages used by its embed player. The [mixer](extension/mixer.js) leaves Twitch's own controls available.
- **Streamer lookup.** With **Search 7TV as I type** enabled (the default), a short pause after typing a username prefix of at least two characters can trigger a read-only query to `https://7tv.io/v3/gql`. The [search code](extension/search.js) sends the normalized prefix, omitting cookies and the referrer. It does not send the other channel or a pasted URL to 7TV. As with other web requests, the receiving service sees your IP address. Only Twitch-linked results are used. You can disable this lookup in the popup for both search fields and in-page editing.
- **Profile pictures.** The extension loads images from `static-cdn.jtvnw.net` for displayed channel names. If a directory result has no suitable image, it can read public social preview metadata from `www.twitch.tv/<channel>`. These requests omit credentials and referrers. They still occur for local matches when 7TV lookup is disabled. A missing image falls back to an initial.

Suggestions and picture URLs are cached in memory. Double Watch does not save a log of your searches. Remove the extension to clear its browser-local settings. Removing it does not clear browser history, bookmarks or data held by Twitch or 7TV.

## Check the download

1. Open the [release](https://github.com/liammon13/double-watch/releases/latest) and compare the published SHA-256 with the ZIP on your computer. In PowerShell, run `Get-FileHash .\Double-Watch.zip -Algorithm SHA256`.
2. Extract the ZIP and compare the files with the `extension/` folder of that release's source tag, or load that folder directly.
3. To inspect requests, open DevTools for the popup or the viewer, choose Network, filter for `7tv.io` and type a name. Disable the checkbox, then try another name to compare.
