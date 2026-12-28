# <img src="extension/icons/48.png" width="36" alt=""> Double Watch

Watch two Twitch streams in one browser tab. See which favorites are live, pick a channel for each player, and adjust both volumes from the center strip. Available as an unpacked extension for Brave, Chrome and Edge on desktop.

**[Download Double Watch](https://github.com/liammon13/double-watch/releases/latest/download/Double-Watch.zip)** · [Release notes and checksum](https://github.com/liammon13/double-watch/releases/latest) · [Permissions and privacy](PRIVACY.md) · [Browse the extension source](extension/)

![Side-by-side viewer with twin faders, the first stream at 72% and the second muted](docs/viewer.png)

*These previews show the extension with illustrated sample streams and profiles. The viewer uses Twitch’s embedded players.*

## Install

1. Download **Double-Watch.zip**, extract it and keep the extracted folder.
2. Open `brave://extensions`, `chrome://extensions` or `edge://extensions`. Enable **Developer mode**.
3. Choose **Load unpacked** and select the folder containing `manifest.json`. If you downloaded the source code, select the [extension](extension/) subfolder.
4. Pin **Double Watch** from the extensions menu and look for the mint and purple play buttons.

### Updating an existing install

Extract the new ZIP into the same folder, click **Reload** on the extensions page and refresh open Double Watch tabs. Check the version in the popup footer. The twin faders are available starting with **v1.4.0**. GitHub installs require manual updates.

## Pick your streams

<p>
  <img src="docs/picker.png" alt="Two selected channels with avatars, stars, clear buttons and swap" width="31%" align="top">
  <img src="docs/search.png" alt="Searching for a second streamer with picture suggestions" width="31%" align="top">
  <img src="docs/favorites.png" alt="Favorite channels sorted with live games and viewer counts first" width="31%" align="top">
</p>

1. Type a channel name, `@username` or a Twitch channel link. Choose a suggestion with the mouse or use the arrow keys and Enter. Press Esc to dismiss the list. You can always type a full username even when there’s no suggestion.
2. Choose **Side by side** or **Stacked**. Player 1 goes on the left or top, player 2 goes on the right or bottom. **Swap** exchanges their positions. The **×** clears one field.
3. Select **Watch both**. The first stream uses its saved volume and mute setting. The second starts muted. Click a profile picture in the center strip to hear just that channel, or raise both sliders to mix the sound.

Starting on a Twitch channel fills in that channel and reuses the tab so a third copy won't keep playing. From other pages, Double Watch opens a new tab.

## Go back to one stream

<img src="docs/exit.png" alt="Exit split menu with a choice of two channels" width="365">

Click **Exit split** in the top right and choose the streamer to keep watching. Both embedded players close and the selected channel opens on Twitch in the same tab. Press **Esc** to close the menu and keep both streams playing.

You can also open the extension while watching two streams, clear one field with **×**, then click **Watch [name] only**. Your last pair and layout stay saved for next time.

## Favorites and live status

Click the **star** next to a search field or above a player to save that streamer. Open **Favorites** in the popup or the viewer to see live channels first, with their current game or category and approximate viewer count. Click a filled star to remove it. Favorites stay in this browser profile and are independent of Twitch follows.

Choose **1** or **2** next to a favorite. In the popup this fills the channel field. In the viewer it immediately changes that player while the other one keeps playing. Use the circular arrow in Favorites to refresh the list. A failed lookup shows **Status unavailable**.

### Online preferences

Both switches start on. No additional browser permissions are needed for favorites.

- **Search with 7TV** sends partial usernames to 7TV for suggestions after two characters. Turn it off to match only your favorites, last pair and a built-in list.
- **Live details via IVR** checks saved usernames with IVR when you open Favorites, then every 90 seconds while the list stays visible. To skip all live lookups, turn this off in Favorites before saving your first channel.

Twitch can still receive requests for profile pictures with both switches off. See [permissions and privacy](PRIVACY.md) for details.

## Listen and adjust

The two faders sit between the streams. Each one shows the channel picture, volume and mute button. In **Stacked** view, the left fader controls the top stream and the right fader controls the bottom stream.

Select **Hide mixer** next to Favorites to give the videos more space. The resize grip stays in place. Select **Show mixer** to bring the faders back. In narrow windows, look for the two-slider icon. The viewer remembers this choice after a refresh.

Double Watch remembers each streamer's last nonzero volume and whether you muted them. A dimmed fader shows the level that unmuting will restore. You can also use Twitch's own controls while the mixer is hidden.

- **Player 1** is the left or top stream. On a fresh start or refresh it uses that channel's saved settings. For a new channel, Double Watch checks Twitch's usual volume and mute settings in this browser. If Twitch has no saved volume, it uses your last main volume or 25% on first use.
- **Player 2** always starts muted, even if you listened to both streams last time. Click its speaker to bring back its own volume. Starting in this slot leaves the streamer's saved preference intact.
- **Swap** moves the playing streams with their sound. After a refresh, the new first channel gets priority. If you already have the second stream playing aloud and replace the first, the incoming stream stays quiet.

| To do this | Use this control |
| --- | --- |
| Hear just one stream | Click its picture on the center strip. Click the other picture to switch. |
| Mix both streams | Raise each slider to the volume you want. Click a speaker to mute or unmute. |
| Temporarily silence everything | Click **Mute all** in the top bar. **Restore audio** brings back only the channels that were audible. Both actions work with the mixer hidden. |
| Change the layout | Choose **Side by side** or **Stacked**. Use **Swap** to exchange positions without reloading. |
| Resize a stream | Drag the center grip between the two volume controls. Click the split percentage to return to equal sizes. |
| Show one or both chats | Click **Chat** above each player. Drag the grip beside a chat to adjust its size. |
| Adjust a divider by keyboard | Tab to the grip and press the arrow keys. Press Enter or double-click to reset. |
| Change a channel | Click the pencil next to the name. Select a match or enter the full username and click **Watch**. |
| Retry a stream | Click the circular arrow above that player. |
| Make both streams fullscreen | Use the top-right button. Press Esc to exit. |

The viewer remembers the last pair, layout, split sizes and chat preferences on this device. Bookmark the viewer tab to return to that pair with the extension installed.

## Playback tips

- If autoplay is blocked, click Play in each video. If your browser blocks sound, click the speaker in the center strip. Hover over the video for Twitch’s own sound, quality and fullscreen controls. If the center controls remain disabled, use Twitch's controls and try the reload button.
- Twitch requires [at least 400 × 300 pixels per player](https://dev.twitch.tv/docs/embed/video-and-clips/). Narrow windows stack automatically. Small windows may need scrolling. Try fullscreen or hide a chat for more room.
- Twitch handles offline channels, ads, consent prompts, login and playback restrictions. Two streams use more bandwidth, so try lowering quality on one if playback stutters.

## Inspect and test

The browser loads [extension/](extension/) directly. No build, third-party runtime packages or developer keys are required. The [privacy guide](PRIVACY.md) maps permissions and requests to their implementation.

For the automated tests, install Node.js 22 or later and run these commands at the repository root.

```sh
npm ci
npx playwright install --no-shell chromium
npm test
```

The [tests](tests/viewer.test.mjs) use a disposable profile with simulated Twitch, 7TV and IVR responses. Set `BROWSER_PATH` to test an installed Brave, Chrome or Edge executable. Run `npm run icons` to regenerate the PNG icons from the vector mark.

To make a ZIP from the current commit, run `git -c core.autocrlf=false archive --format=zip --output=Double-Watch.zip HEAD:extension`. The flag preserves file contents on Windows without changing your Git configuration. Compare the extracted files with the matching tag's `extension/` directory. ZIP timestamps can differ.

[Report an issue](https://github.com/liammon13/double-watch/issues/new) with your browser, extension version and steps to reproduce it. Remove personal details before attaching screenshots.

Double Watch is independent of Twitch, 7TV and IVR.
