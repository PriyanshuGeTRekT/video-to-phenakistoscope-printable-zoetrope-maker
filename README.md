<div align="center">

<img src="docs/icon.png" width="96" alt="WhirlClip icon">

# WhirlClip

**Printable zoetrope and phenakistoscope maker that starts from your own video**

Turn a phone video into a spinning paper movie: pick a short moment, print one sheet, cut it out and spin.

**[Open WhirlClip](https://priyanshugetrekt.github.io/video-to-phenakistoscope-printable-zoetrope-maker/)** · [How to use it](#quick-start) · [FAQ](#faq) · [Report a bug](https://github.com/PriyanshuGeTRekT/video-to-phenakistoscope-printable-zoetrope-maker/issues/new?template=bug_report.yml)

[![Tests](https://img.shields.io/github/actions/workflow/status/PriyanshuGeTRekT/video-to-phenakistoscope-printable-zoetrope-maker/test.yml?branch=main&style=flat-square&label=tests)](https://github.com/PriyanshuGeTRekT/video-to-phenakistoscope-printable-zoetrope-maker/actions/workflows/test.yml)
[![Stars](https://img.shields.io/github/stars/PriyanshuGeTRekT/video-to-phenakistoscope-printable-zoetrope-maker?style=flat-square&color=cb402b)](https://github.com/PriyanshuGeTRekT/video-to-phenakistoscope-printable-zoetrope-maker/stargazers)
[![License: MIT](https://img.shields.io/github/license/PriyanshuGeTRekT/video-to-phenakistoscope-printable-zoetrope-maker?style=flat-square&color=cb402b)](LICENSE)
![Runs in the browser](https://img.shields.io/badge/runs%20in-the%20browser-cb402b?style=flat-square)
![No install](https://img.shields.io/badge/-no%20install-cb402b?style=flat-square)
![Nothing uploaded](https://img.shields.io/badge/-nothing%20uploaded-cb402b?style=flat-square)

<a href="https://priyanshugetrekt.github.io/video-to-phenakistoscope-printable-zoetrope-maker/"><img src="docs/banner.png" width="100%" alt="WhirlClip: turn a phone video into a spinning paper movie"></a>

</div>

## Why

A phenakistoscope is a paper disc that shows a tiny film when you spin it in front of a mirror. A zoetrope does the same with a drum. Most printable templates are blank: you have to draw every picture yourself. WhirlClip takes the pictures out of a video of your dog, your cat or a toy, puts them in the right place and gives you a sheet that is ready to cut.

## What you get

- **Your own video as the start** - choose up to 3 seconds and crop to the subject. 8, 10, 12 or 16 evenly spaced pictures.
- **Help with the loop** - a search for a stretch that ends the way it begins, a blend for the seam, or playing there and back. A note tells you if you will see a jump.
- **Two toys** - a disc with viewing slits and a centre mark, or a zoetrope strip with glue tabs and a round base.
- **A preview you can grab** - flick the disc to spin it. See the smear without slits, the moving pictures through the slits, or both with a looking glass.
- **Old toy looks** - six colour themes, five borders, and an *old print* or *engraved* look for the pictures. A plain background can be removed.
- **True size on paper** - A4 or Letter, cut lines and a 5 cm check ruler. Print it, or save a PDF or PNG with 300 dots per inch. No watermark on the toy.
- **A short build guide** - card, pin and pencil, with a mirror or by filming the disc with a phone, including the speed it has to turn.

## Open it

| Where | How |
|---|---|
| Phone, tablet, laptop or PC | **[Open WhirlClip](https://priyanshugetrekt.github.io/video-to-phenakistoscope-printable-zoetrope-maker/)**. There is nothing to install and no account |
| Your own copy | Download this repo and see [Run it yourself](#run-it-yourself) |

## Screenshots

| | |
|---|---|
| <img src="docs/main.png" alt="The disc through the slits, with the built-in example" width="420"> | <img src="docs/glass.png" alt="The looking glass shows the pictures standing still inside a spinning blur" width="420"> |
| The disc through the slits, with the built-in example | The looking glass: slits inside, bare eye outside |
| <img src="docs/video.png" alt="An MP4 of a rubber duck turned into a disc" width="420"> | <img src="docs/drum.png" alt="The zoetrope drum" width="420"> |
| An MP4 (a drawn rubber duck) turned into a disc | The zoetrope drum |
| <img src="docs/phone.png" alt="Phone size" width="210"> | <img src="docs/phone-colours.png" alt="Phone size, choosing colours" width="210"> |
| Phone size | The disc stays in view while you change it |

## Quick start

1. Press **Open a video**. A clear subject, a plain background and a repeating movement work best.
2. Drag the frame over the subject. Drag the red handles to choose the moment, or press **Find a stretch that loops well**.
3. Choose the number of pictures, the colours and the border.
4. On **Print**, pick A4 or Letter and save the PDF. Print it at 100 % and measure the ruler: it must be 5 cm.
5. Glue it to card, cut, pin it to a pencil eraser and spin. The page has a build guide with drawings.

Keys: `Space` spin or stop · arrow keys turn the toy by one picture · `Shift` + arrows move the looking glass · `Ctrl+Z` undo · in the crop view, arrows move and `+` `-` resize

## How it works

[js/engine.js](js/engine.js) works out the picture times, the geometry in millimetres, the loop search, the background removal and the PDF file. [js/art.js](js/art.js) draws the disc, the strip and the sheets. [js/toy.js](js/toy.js) is the preview: without slits it averages many turned copies of the disc, and through the slits it only turns the disc by whole picture steps, which is what the slits do for your eye. It is a drawing of the effect, not a measurement of your eye or your printer.

## FAQ

**How many pictures does a zoetrope need?**
Twelve is a good start. Eight gives bigger pictures and rougher movement, sixteen is smoother but smaller.

**Why do I need slits?**
Without them the pictures slide past your eye and smear. A slit gives you one short look per picture. If you only want to film the disc, you can switch the slits off.

**Which way do I spin it?**
Follow the arrow in the middle: anticlockwise, seen from the picture side. The other way plays the film backwards. The drum turns anticlockwise, seen from above.

**How fast must it turn for a phone camera?**
Divide the frame rate by the number of pictures. At 30 pictures a second and 12 pictures that is 2.5 turns a second, or 150 a minute. The build guide on the page does the sum for you.

**Is this AI?**
No. It is ordinary drawing and video code in your browser.

**Can it remove any background?**
No, only a plain one, by colour. A busy room stays.

## Troubleshooting

| Problem | What to do |
|---|---|
| "Your browser cannot read this video" | Phones often save HEVC. Set the camera to *Most Compatible*, or convert the clip to MP4 (H.264). |
| The ruler is not 5 cm | Turn off *fit to page* and print at 100 %. |
| The film jumps at one point | Try *Find a stretch that loops well*, *Blend*, or *There and back*. |
| The real disc looks blurred | Use narrower slits, more light on the pictures and a steady spin. Pictures always look a little narrower through real slits than on the screen. |
| After closing the page the crop is locked | The clip itself is not kept, only the finished pictures. Open the video again. |

## What has been tested

- Automatic tests check the picture times, equal angles and order for 8, 10, 12 and 16 pictures, that no slit cuts a picture, the page sizes and the 5 cm ruler (measured in the finished sheet and in the PDF).
- The page was tried in Chrome on Windows at computer size and in phone-size windows, with the examples and an H.264 MP4 from opening to PDF. H.264 MOV, HEVC MOV and WebM (VP8, VP9) test clips opened too; whether HEVC opens depends on your computer.
- **Not tested yet:** real phones, Safari, Firefox, and a sheet printed on a real printer, cut out and spun.

## Privacy

Your video never leaves your device. The finished small pictures and your settings stay in this browser (local storage) so you can go on later. There is no tracking and no request to any other server.

## Run it yourself

It is plain HTML and JavaScript with no build step. Download the repo and open `index.html`, or:

```bash
git clone https://github.com/PriyanshuGeTRekT/video-to-phenakistoscope-printable-zoetrope-maker.git
cd video-to-phenakistoscope-printable-zoetrope-maker
npx serve .
```

Tests:

```bash
node test/engine.test.js
```

## More free tools by PriyanshuGeTRekT

| Tool | What it does |
|---|---|
| [SofaShuffle](https://github.com/PriyanshuGeTRekT/furniture-arrangement-generator-room-layout) | Free furniture arrangement generator |
| [LateMirror](https://github.com/PriyanshuGeTRekT/delayed-mirror-video-delay-app) | Free video delay app |
| [NegaPeek](https://github.com/PriyanshuGeTRekT/view-old-film-negatives-with-phone) | View old film negatives with your phone |
| [SoundFlip](https://github.com/PriyanshuGeTRekT/SoundFlip) | Switch audio output (headset ↔ speakers) with one hotkey (Windows) |
| [PingPulse](https://github.com/PriyanshuGeTRekT/PingPulse) | Live ping, jitter & packet-loss monitor: is it your Wi-Fi or your ISP? (Windows) |
| [ShortsCut](https://github.com/PriyanshuGeTRekT/ShortsCut) | Turn horizontal videos into 9:16 Shorts, TikToks & Reels (Windows) |
| [MonitorPin](https://github.com/PriyanshuGeTRekT/open-app-on-specific-monitor-windows) | Make any app always open on the monitor you choose (Windows) |
| [DingDetective](https://github.com/PriyanshuGeTRekT/find-usb-device-disconnect-sound-windows) | Find the device behind the random USB disconnect sound (Windows) |
| [SleepWhenDone](https://github.com/PriyanshuGeTRekT/shutdown-pc-when-download-finishes) | Shut down or sleep when a download or program finishes (Windows) |
| [MicLock](https://github.com/PriyanshuGeTRekT/lock-microphone-volume-windows) | Lock your microphone volume so apps can't change it (Windows) |
| [EarGuard](https://github.com/PriyanshuGeTRekT/windows-max-volume-limiter-headphones) | Set a max volume limit per headphone or speaker (Windows) |
| [CursorCage](https://github.com/PriyanshuGeTRekT/lock-mouse-to-monitor-while-gaming) | Lock your mouse to one monitor while gaming (Windows) |
| [SleepSleuth](https://github.com/PriyanshuGeTRekT/why-wont-my-pc-sleep-windows) | Find out why your PC won't sleep and what woke it (Windows) |
| [WinClicker](https://github.com/PriyanshuGeTRekT/WinClicker) | Auto clicker, key presser and macro recorder that works in the background (Windows) |
| [Brightness Tray](https://github.com/PriyanshuGeTRekT/Universal-Monitor-Brightness-control) | Brightness slider for every monitor (Windows) |
| [Solstice](https://github.com/PriyanshuGeTRekT/solstice-pc-game-streaming-sunshine-moonlight) | One-click PC game streaming to a ROG Ally / handheld (Windows) |
| [Claude Profile Switcher](https://github.com/PriyanshuGeTRekT/Claude-Code-Desktop-Switcher) | Several Claude desktop accounts at once (unofficial) (Win · Mac · Linux) |
| [AgentDeck](https://github.com/PriyanshuGeTRekT/AI-harness-Character-creator) | One GUI to configure your AI coding agents (Win · Mac · Linux) |
| [Clash Rekt Bot](https://github.com/PriyanshuGeTRekT/Clashofclans-REKTBOT) | Free Clash of Clans farming bot (Win · Mac · Linux) |
| [Warden](https://github.com/PriyanshuGeTRekT/warden-mac-safety-check-scam-shield) | Safety check + tech-support scam shield (macOS) |
| [Hearth](https://github.com/PriyanshuGeTRekT/hearth-simple-mac-for-seniors) | Simple big-button Mac for seniors (macOS) |
| [Mulligan](https://github.com/PriyanshuGeTRekT/mulligan-undo-deleted-files-mac) | Undo deleted files on Mac (macOS) |
| [MacMate](https://github.com/PriyanshuGeTRekT/macmate-macos-all-in-one-tool) | All-in-one menu bar app (macOS) |
| [LaneFuse](https://github.com/PriyanshuGeTRekT/use-wifi-and-ethernet-at-the-same-time) | Use Wi-Fi, Ethernet and phone data at the same time (Windows, macOS, Linux) |

Videos on the [GET REKT YouTube channel](https://www.youtube.com/channel/UCMAALSgiUMjkYTxhzrQhMsg).

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 PriyanshuGeTRekT. The fonts in `fonts/` are under the SIL Open Font License, see [docs/CREDITS.md](docs/CREDITS.md).
