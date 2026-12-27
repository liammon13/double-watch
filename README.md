# <img src="extension/icons/48.png" width="36" alt=""> Double Watch

Watch two Twitch streams in one browser tab. Drag the divider to give one player more room, mix their audio separately and open either chat. Available as an unpacked extension for Brave, Chrome and Edge on desktop.

**[Download Double Watch](https://github.com/liammon13/double-watch/releases/latest/download/Double-Watch.zip)** · [Release notes and checksum](https://github.com/liammon13/double-watch/releases/latest) · [Permissions and privacy](PRIVACY.md) · [Browse the extension source](extension/)

![Side-by-side viewer with separate audio sliders set to 72% and 28%](docs/viewer.png)

*These previews show the extension with illustrated sample streams and profiles. The viewer uses Twitch’s embedded players.*

## Install

1. Download **Double-Watch.zip**, extract it and keep the extracted folder.
2. Open `brave://extensions`, `chrome://extensions` or `edge://extensions`. Enable **Developer mode**.
3. Choose **Load unpacked** and select the folder containing `manifest.json`. If you downloaded the source code, select the [extension](extension/) subfolder.
4. Pin **Double Watch** from the extensions menu and look for the mint and purple play buttons.

**Updating an existing install** — Replace the files in the same folder, click **Reload** on the extensions page and refresh the viewer tab. GitHub installs require manual updates.

## Find a streamer

<img src="docs/search.png" alt="Channel search with profile pictures, 7TV preference and layout controls" align="right" width="286">

Open Double Watch and type a channel name, `@username` or a Twitch channel link. Choose a suggestion with the mouse or use the arrow keys and Enter. Press Esc to dismiss the list. Choose a layout and select **Watch both**.

Starting on a Twitch channel fills in that channel and reuses the tab so a third copy won't keep playing. From other pages, Double Watch opens a new tab.

**Search 7TV as I type** is on by default. Once you type two characters, Double Watch can send the partial username to 7TV to find more channels. Turn this off in the popup for local matching in both the popup and the viewer. Twitch can still receive requests for profile pictures. See [what gets sent](PRIVACY.md).

Suggestions include your last pair, a built-in selection of channels and matches linked to Twitch in 7TV's directory. The list is incomplete. You can always type the full username and press Enter without selecting a suggestion.

<br clear="right">

## Listen and adjust

Both streams start muted. Match the picture on the center strip to the channel above the video.

| To do this | Use this control |
| --- | --- |
| Hear just one stream | Click its picture on the center strip. Click the other picture to switch. |
| Mix both streams | Raise each slider to the volume you want. Click a speaker to mute or unmute. |
| Change the layout | Choose **Side by side** or **Stacked**. Use **Swap** to exchange positions without reloading. |
| Resize a stream | Drag the center grip between the two volume controls. Click the split percentage to return to equal sizes. |
| Show one or both chats | Click **Chat** above each player. Drag the grip beside a chat to adjust its size. |
| Adjust a divider by keyboard | Tab to the grip and press the arrow keys. Press Enter or double-click to reset. |
| Change a channel | Click the pencil next to the name. Select a match or enter the full username and click **Watch**. |
| Retry a stream | Click the circular arrow above that player. |
| Make both streams fullscreen | Use the top-right button. Press Esc to exit. |

The viewer remembers the last pair, layout, split sizes and chat preferences on this device. Bookmark the viewer tab to return to that pair with the extension installed.

## Playback tips

- If autoplay is blocked, click Play in each video. Hover over the video for Twitch’s own sound, quality and fullscreen controls. If the center controls remain disabled, use Twitch's controls and try the reload button.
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

The [tests](tests/viewer.test.mjs) use a disposable profile with simulated Twitch and 7TV responses. Set `BROWSER_PATH` to test an installed Brave, Chrome or Edge executable. Run `npm run icons` to regenerate the PNG icons from the vector mark.

To make a ZIP from the current commit, run `git -c core.autocrlf=false archive --format=zip --output=Double-Watch.zip HEAD:extension`. The flag preserves file contents on Windows without changing your Git configuration. Compare the extracted files with the matching tag's `extension/` directory. ZIP timestamps can differ.

[Report an issue](https://github.com/liammon13/double-watch/issues/new) with your browser, extension version and steps to reproduce it. Remove personal details before attaching screenshots.

Double Watch is independent of Twitch and 7TV.
