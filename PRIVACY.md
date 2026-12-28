# Permissions and privacy

Double Watch 1.4.0 saves favorites and settings in your browser profile. Starring a channel does not follow it on Twitch. The extension has no developer-operated server, analytics, telemetry or advertising code.

## Control online lookups

These settings are independent. Each applies to both the popup and the viewer.

| Setting | What happens when enabled | How to turn it off |
| --- | --- | --- |
| **Search with 7TV** | Typing at least two username characters can send the partial name to 7TV for suggestions. | Turn off the switch in the popup. Suggestions can still come from your favorites, your last pair and a built-in list. |
| **Live details via IVR** | Opening Favorites can send saved channel names to IVR for live status, game and viewer counts. | Turn off the switch in Favorites. You can still save and select channels. |

Both settings start on. To prevent the first IVR lookup, open **Favorites** while the list is empty and turn off **Live details via IVR** before saving a channel. With either or both switches off, Twitch can still receive requests for profile pictures, playback and chat.

## What stays in your browser

Double Watch uses [local extension storage](https://developer.chrome.com/docs/extensions/reference/api/storage) for the last channel pair, favorite usernames, layout, divider positions, mixer visibility, chat visibility and sizes, and the two lookup settings. These settings are shared across Double Watch tabs in the same profile. The extension does not sync them across devices.

The [audio controls](extension/audio.js) also save the last main volume and the last nonzero volume and mute choice for each channel you adjust. These entries include the channel login and are independent of favorites. When the main channel has no saved preference, the viewer reads Twitch's `volume` and `video-muted` settings from the site's local storage. Double Watch does not write to either Twitch setting. It does not send audio preferences to 7TV or IVR.

Search results, picture URLs and live details are cached in memory. Double Watch does not save a search history, audio recordings or chat messages. Click a filled star to remove a favorite. The last viewed pair is saved separately. Removing the extension clears its local settings. It leaves browser history, bookmarks and records held by other services in place.

## What the extension can access

The [manifest](extension/manifest.json) requests the following access.

| Permission | What it is used for |
| --- | --- |
| `storage` | Saves the local settings and channel names listed above. |
| `https://www.twitch.tv/*` | Reads the active Twitch tab URL when you open the popup, fetches public channel preview metadata for avatars and lets the viewer run on a dedicated Twitch page. |

The host permission covers www.twitch.tv. The [content script](extension/viewer.js) is registered for the dedicated Browse address with the query `?double-watch=1`. The viewer only starts for a top-level page with a valid pair, for example `https://www.twitch.tv/directory?double-watch=1#first/second`. On that page it stops the original Browse page from loading and builds the viewer. This provides the HTTPS parent required for [Twitch embeds](https://dev.twitch.tv/docs/embed/). The [URL validation](extension/channels.js) and [launcher](extension/popup.js) are readable source files.

The extension requests no browsing history, microphone, camera, cookie, tab capture or all-sites permission. It does not collect Twitch credentials or type in chat.

Both channel names appear in the tab title, viewer URL, browser history and any bookmarks or links you share. The viewer is part of a Twitch page. Its displayed suggestions, favorites and channel names can be visible to others looking at your screen and to scripts with access to that page. Check screenshots and screen shares for names you want to keep private.

## Network requests

Services that receive requests can see your IP address. Double Watch omits credentials and the referrer for its directory, live status and profile picture lookups. The embedded Twitch players and chats manage their own requests.

- **7TV suggestions.** After a short pause, [search](extension/search.js) can send the normalized username fragment in a read-only query to `https://7tv.io/v3/gql`. It only accepts letters A–Z, digits and underscores after removing an optional `@`. It does not send a pasted URL, the other channel or your favorites list to 7TV. Suggestions use Twitch-linked accounts. The directory is incomplete, so you can always enter a username directly.
- **IVR live details.** While Favorites is open in a visible popup or viewer, [the favorites list](extension/favorites.js) can request [IVR's public user data](https://api.ivr.fi/v2/docs/). Each request puts up to 12 saved Twitch usernames in the `login` parameter of `https://api.ivr.fi/v2/twitch/user`. IVR can see which names were requested together. The extension uses the name, avatar, live status, game and viewer count. It reuses recent results for about a minute, checks every 90 seconds while open and offers manual refresh. Closing the list, hiding the page or switching off live details stops automatic checks. Counts are rounded and can lag. A missing result or failed request leaves the status unavailable.
- **Twitch profile pictures.** The extension can request avatars for suggestions, favorites and selected channels from `static-cdn.jtvnw.net`. To find a missing image URL it can request the public preview metadata at `www.twitch.tv/<channel>`. Twitch can receive usernames for channels you never open. Missing pictures fall back to initials.
- **Twitch playback and chat.** Each stream loads in a `player.twitch.tv` frame. Each open chat uses a `www.twitch.tv` frame. These pages can use your Twitch session, cookies and additional services under [Twitch's privacy notice](https://www.twitch.tv/p/en/legal/privacy-notice/).
- **Audio controls.** The [mixer](extension/mixer.js) uses [messages](extension/audio.js) to exchange volume and mute settings with the two Twitch player frames. The extension verifies the sending frame and player origin. It does not capture or transmit audio.

## Check the download

1. Open the [release](https://github.com/liammon13/double-watch/releases/latest) and compare the published SHA-256 with the ZIP on your computer. In PowerShell, run `Get-FileHash .\Double-Watch.zip -Algorithm SHA256`.
2. Extract the ZIP and compare the files with the `extension/` folder of that release's source tag, or load that folder directly.
3. Open DevTools for the popup or viewer and choose **Network**. Filter for `7tv.io`, type a new username prefix and inspect the request payload. Filter for `api.ivr.fi`, open Favorites with saved channels and use **Refresh live status** to inspect the requested names. Repeat with the corresponding switches off. You may still see Twitch requests.
4. To [inspect saved settings](https://developer.chrome.com/docs/devtools/storage/extensionstorage), open the popup's DevTools and go to **Application → Storage → Extension Storage → Local**. Keep the values and network logs private when reporting issues.
