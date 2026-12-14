<p align="center"><img src="assets/voyager.svg" width="80" alt=""></p>
<h1 align="center">Voyager Space</h1>
<p align="center">A local media player for Windows. Browse your records, follow the lyrics and explore your videos and photos in one library.</p>
<p align="center">
  <a href="https://yogurtgen.github.io/voyager-space/">Website</a> ·
  <a href="https://github.com/YogurtGen/voyager-space/releases/latest"><strong>Download for Windows x64</strong></a> ·
  <a href="https://github.com/YogurtGen/voyager-space/releases">Release history</a> ·
  <a href="docs/PANDUAN.md">Panduan Bahasa Indonesia</a> ·
  <a href="https://yapp.ink/fensulix">Support me on Yapp</a>
</p>

![Voyager Space showing a blue record in the Songs carousel](docs/images/discs.jpg)

## First launch

1. Open the [latest release](https://github.com/YogurtGen/voyager-space/releases/latest) and run the Windows x64 Setup executable. For an upgrade to 0.1.2 or later, close Voyager and run Setup over the existing installation. Setup detects the registered folder and keeps your library, profile and Vault. For a first install, use **Browse** to select an empty writable folder, then click **Install**. The installer is unsigned. You can check its SHA-256 against the release notes.
2. Open **Voyager Space** from the Start menu. Choose **Music**, **Videos** or **Photos**, then **Add folder**. The media shown in these screenshots is for demonstration and is excluded from Setup.
3. Pick a folder you already use or copy files to **Documents → Voyager Space → Music, Video or Photo**. Voyager detects new files while it is open. **Refresh library** starts a manual scan.

English is the default. Switch to Bahasa Indonesia in **Settings → Language**. Use **Settings → Change location** to choose a new media folder. Existing files stay where they are.

## Explore the library

| Catalogue | Playlists |
| --- | --- |
| [![Three-panel Catalogue view](docs/images/catalogue.jpg)](docs/images/catalogue.jpg) | [![Playlist with artwork and track order](docs/images/playlist.jpg)](docs/images/playlist.jpg) |
| Search your collection, browse by artist, album or genre, and keep the current track in view. Returning from the lobby restores your place during the session. | Drag to reorder tracks, change the cover, or import a local M3U or CSV. Checkmarks show which songs are already included. Removing a track keeps the original file. |
| **Synced lyrics** | **Stars and Spectrum** |
| [![Album art and timed lyrics](docs/images/lyrics.jpg)](docs/images/lyrics.jpg) | [![Audio-reactive star orbits](docs/images/stars.jpg)](docs/images/stars.jpg) |
| Put a matching `.lrc` file beside a song. Click a line to jump to it. The floating player can stay on top and collapse into a small circle when idle. | Watch the rings pulse and stars change speed with the beat. The background takes its colors from the current cover. |
| **Audio studio** | **Space** |
| [![Twelve-band equalizer](docs/images/studio.jpg)](docs/images/studio.jpg) | [![Interactive media sphere](docs/images/space.jpg)](docs/images/space.jpg) |
| Adjust twelve EQ bands, choose an output device and place tracks in a 3D sound field. Orbit and Swing move sources around the listener. Vocal positioning uses a stereo estimate. | Drag the sphere or spin across songs, albums, playlists, videos and photos. Spin again or open the card that lands in the center. |
| **Videos** | **Photos** |
| [![Video browser](docs/images/videos.jpg)](docs/images/videos.jpg) | [![Photo gallery](docs/images/photos.jpg)](docs/images/photos.jpg) |
| Change speed, set an A–B loop, pan around an equirectangular 360° video and organize clips with artist names and tags. | Browse the gallery, crop a photo or improve contrast on paper scans. Combine images into a PDF or export up to 40 pages as PNG files. |

**History** shows listening time and top tracks, artists and genres by year. The **sleep timer** can stop playback at the end of a track, after 30 minutes or after a custom interval.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| **Ctrl + K** | Search the library |
| **M** | Return to the lobby |
| **Esc** | Close the current dialog, exit full screen or go back one level |
| **F11** | Toggle full screen |
| **T** | Switch the background in Space |

## Local files and online features

Playback, saved lyrics, playlists and history work offline. Library edits are stored in the local profile. Online operations send the relevant link or track information to the selected service.

- **Music imports** can use YouTube, YouTube Music and SoundCloud links. Spotify and Apple Music links supply public metadata only. With your permission, Voyager searches YouTube Music and YouTube for a matching recording. Matching can be imperfect. Enable SoundCloud as a fallback or search it alone. **Needs review** lets you open candidate links, compare uploaders and durations, then explicitly select which recordings to save.
- **Metadata and lyrics** can use iTunes for artwork and track details and LRCLIB for lyrics. Both options are enabled by default in the download dialog and can be turned off. Availability varies by track and service. Only save media you have permission to download.
- **Voyager Vault** is experimental. Keep a separate backup and store your recovery key safely. **Encrypt a copy** keeps the original. **Move to Vault** moves it to the Recycle Bin after verification. Resetting the Vault permanently deletes its encrypted videos.

Starting in 0.1.2 the Windows app checks GitHub Releases at startup. Choose **Later**, **Remind me in 7 days**, or **Update**. You can also check manually in Settings. Voyager verifies the installer size and SHA-256 against GitHub before opening Setup. Finish the installation in the wizard.

To uninstall, close Voyager and use **Windows Settings → Apps → Installed apps → Voyager Space**. Your media, profile and Vault remain on the computer.

## Download website

GitHub Actions publishes the download site from `docs/` on changes to the site or a GitHub release. Attach the Windows installer as `Voyager-Space-Setup-<version>-x64.exe` before publishing and mark the stable release as latest. The workflow reads GitHub's latest release once and writes the download links, version and file size into the published HTML. Drafts and prereleases are excluded. If the release has no matching installer, the buttons open the release page. To refresh manually, run **Publish download page** from Actions.

The spinning disc plays Spotify previews of three NoCopyrightSounds releases. The player loads only when you press Play. Each preview links to its official download page on NCS. No recordings are bundled with the website or Windows installer.

## Build on Windows x64

Use Node.js 24 x64, npm and Git. For development, run the following in PowerShell.

```powershell
git clone https://github.com/YogurtGen/voyager-space.git
cd voyager-space
npm ci
npm start
```

The development build includes test media for UI work and screenshot generation. The release build uses a separate staging folder and excludes those files.

For the download tools and full test suite, place the Windows executables from [FFmpeg 9.1 essentials](https://github.com/GyanD/codexffmpeg/releases/tag/9.1) and [yt-dlp 2026.12.06](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.06) together in a directory. Pass that directory or an installed Voyager Space folder to `npm run vendor`. This verifies both checksums before copying the tools into `vendor/`.

```powershell
npm run vendor -- "D:\Tools\Voyager"
npm test
npm run screenshots
```

To build Setup, install NSIS 3 with Modern UI 2. Set `MAKENSIS` if the compiler is outside your PATH.

```powershell
$env:MAKENSIS = "C:\Program Files (x86)\NSIS\makensis.exe"
npm run installer
```

The Windows installer is written to `output/`. See [third-party notices](THIRD_PARTY.md) for component credits, licenses and upstream sources.
