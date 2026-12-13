const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const hashes = {
  'ffmpeg.exe':
    'ed8f66cb877087a96f5bbb40a2944f0e764f2ad8870d5cb647360d912e62bc07',
  'yt-dlp.exe':
    'ac8abef21e2c2a6a341cff7969b05497aad40390b22beb5ab1bd1cdcf8792df5',
}
function verify(dir = 'vendor') {
  for (const [name, hash] of Object.entries(hashes)) {
    const file = path.join(dir, name)
    if (!fs.existsSync(file))
      throw Error(
        'Missing ' + file + '. See the build instructions in README.md.',
      )
    if (
      crypto
        .createHash('sha256')
        .update(fs.readFileSync(file))
        .digest('hex') !== hash
    )
      throw Error('Unexpected SHA-256 for ' + file)
  }
}
if (require.main === module) {
  const src = process.argv[2]
  if (src) {
    const dir = fs.existsSync(path.join(src, 'resources/app/dist/bin'))
      ? path.join(src, 'resources/app/dist/bin')
      : src
    verify(dir)
    for (const name of Object.keys(hashes))
      fs.copyFileSync(path.join(dir, name), path.join('vendor', name))
  }
  verify()
  console.log('Verified FFmpeg and yt-dlp.')
}
module.exports = { verify }
