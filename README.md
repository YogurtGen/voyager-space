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

## Fix a song in your library

Right-click a local song or open its **…** menu.

- **Refind this song** searches by title and artist. You can also paste a supported track link or pick a local audio file. Spotify and Apple Music links identify the recording for a search on other sources. Select a result and choose **Save & preview** to listen. **Keep both** leaves the original in place. **Replace** sends the old audio to the Windows Recycle Bin and transfers its playlist positions, favorites and queue entries to the new recording.
- **Delete song** shows the file path before moving the audio to the Recycle Bin and removing its library references. Separate lyric files stay in place. To keep the file and remove it from just one playlist, choose **Remove from playlist**.
- **Auto-find details** fills missing artwork, artist, album, genre and lyrics. Use **Settings → Scan music folders** for one folder or all music folders. For untagged music, names like `Artist - Title.mp3` work best.

**Settings → Auto-find song details** is off by default. Enabling it checks manually imported songs and watches for new additions. Lookups send metadata from tags or filenames to iTunes and LRCLIB. Audio stays on the device. Matches are saved in the Voyager profile and do not rewrite the source files. Existing artwork, edits and local lyrics take priority.

## Discord Rich Presence

Turn on **Settings → Discord Rich Presence** to show your current song, artist and progress on your Discord profile. Open the Discord desktop app and allow activity sharing in Discord. Pausing, switching to video, opening Vault or turning sharing off clears the music activity.

Sharing is off by default. Voyager can use public artwork URLs saved with new imports. **Look up missing covers** optionally sends the artist and title to iTunes to find a matching public cover. Local images and media files stay on your device.

## Video controls

Choose **180°** or **360°** for equirectangular video. Drag to look around. In **Box**, your current video plays in front of you. Click another wall to add a video from your library or disk. Headphones make it easier to hear the direction of each source. Click a wall to mute it or remove an extra video. Leaving Box closes the extra videos.

Use **Ctrl + scroll** or pinch to zoom in on the pointer. Click the percentage to reset. The **1×** menu offers speeds from 0.25× to 3×. Slowing down lowers the pitch by default. Enable **Keep pitch when slowed** to retain the original key.

Below 1×, **Smooth slow motion** uses GPU optical flow to estimate intermediate frames on your device. In Box, only the focused video uses optical flow. Fast motion and overlapping subjects can still cause distortion. Turn off the option to show the original frames.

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

Starting with 0.1.3, Voyager migrates playlists from Chromium storage into a separate file on first launch. **Settings → Playlist backups → Open backup folder** opens the folder containing `library.json` and, after edits, `previous.json`. Copy `library.json` outside the profile for an independent backup. To restore missing playlists, close Voyager, put a copy named `restore.json` in that folder, and reopen the app. Existing IDs and names take priority. The file contains playlist details and references to local tracks. Keep your audio files in their original locations.

- **Music imports** support YouTube, YouTube Music and SoundCloud playlists. Spotify and Apple Music links supply public metadata only. You can search YouTube Music, YouTube, SoundCloud, Bandcamp, Audius and your local library for matches. **Auto Review** preselects the closest candidate for each track. Uncertain picks stay checked in **Need recheck**. Compare versions, change a source or uncheck a track before confirming with **Download selected**. Matching uses metadata and cannot establish that recordings are identical.
- **Photo timeline** groups local photos by year and month. Highlights use local date and location tags when present, with the file modification date as a fallback. In Space, open a photo or video card to jump to its position in the library.
- **Metadata and lyrics** can use iTunes for artwork and track details and LRCLIB for lyrics. Both options are enabled by default in the download dialog and can be turned off. Availability varies by track and service. Only save media you have permission to download.
- **Voyager Vault** is experimental. Keep a separate backup and store your recovery key safely. **Encrypt a copy** keeps the original. **Move to Vault** moves it to the Recycle Bin after verification. Resetting the Vault permanently deletes its encrypted videos.

Starting in 0.1.2 the Windows app checks GitHub Releases at startup. Choose **Later**, **Remind me in 7 days**, or **Update**. You can also check manually in Settings. Voyager verifies the installer size and SHA-256 against GitHub before opening Setup. Finish the installation in the wizard.

To uninstall, close Voyager and use **Windows Settings → Apps → Installed apps → Voyager Space**. Your media, profile and Vault remain on the computer.

## Download website

GitHub Actions publishes the download site from `docs/` on changes to the site or a GitHub release. Attach the Windows installer as `Voyager-Space-Setup-<version>-x64.exe` before publishing and mark the stable release as latest. The workflow reads GitHub's latest release once and writes the download links, version and file size into the published HTML. Drafts and prereleases are excluded. If the release has no matching installer, the buttons open the release page. To refresh manually, run **Publish download page** from Actions.

The spinning disc plays Spotify previews of three NoCopyrightSounds releases. The player loads only when you press Play. Each preview links to its official download page on NCS. No recordings are bundled with the website or Windows installer.

## Floating Lyric

Play a song with synced lyrics, click **Floating Lyric** in Catalogue or the captions icon beside the microphone, and choose an open window. Drag the lyrics over the preview, adjust rotation and 3D tilt, then enable the overlay. Voyager requests a local snapshot of the selected window for positioning. Use **Refresh preview** to update it. Some windows block previews. The overlay is click-through and appears only while the selected window is active and music is playing. For games, use windowed or borderless mode.

**Include lyrics** looks for word timing on [LRCLIB](https://lrclib.net/docs) first, then line timing, then plain text. The matching lyrics are saved as a local `.lrc` beside the MP3. Existing lyric files are preserved. For an older track, use **Lyrics → Find lyrics on LRCLIB** to update the lyrics in Voyager.

**Invert** shows one uppercase word at a time. Choose violet, monochrome or a custom tint. The letters darken over bright areas and brighten over shadows. With this style enabled, Voyager periodically samples the selected window while it is active and lyrics are visible. Images stay in memory on your PC. If the window blocks capture, the letters use a tinted gradient instead. At 100% transparency only the outline remains.

**Drift** brings in handwritten words from below with a gentle turn. The phrase shifts as each new word lands. Long lines split into short groups. **Paper Style** builds a line from individual paper cutouts. Drift, Paper Style and Invert use Enhanced LRC timestamps when available. For regular LRC, the first word appears at the line timestamp and the remaining word times are estimated.

**Classic** scrolls the current line to the center and highlights it like Now Playing. The neighboring lines fade toward the edges. Glass and Neon show one full line at a time. Choose the window again after closing it.

## Build on Windows x64

Use Node.js 24 x64, npm and Git. The Windows build compiles the window tracker using the 64-bit .NET Framework C# compiler in Windows. For development, run the following in PowerShell.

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
