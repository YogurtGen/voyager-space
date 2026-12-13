const fs = require('node:fs')
const path = require('node:path')
const { _electron } = require('playwright-core')
async function build() {
  const svg = fs.readFileSync('assets/voyager.svg', 'utf8')
  const profile = fs.mkdtempSync(path.resolve('tests/profile-'))
  const app = await _electron.launch({
    executablePath: require('electron'),
    args: ['--user-data-dir=' + profile, '--mute-audio', '.'],
  })
  try {
    const page = await app.firstWindow()
    const sizes = [16, 20, 24, 28, 32, 40, 48, 64, 96, 128, 256]
    const images = await page.evaluate(
      async ({ svg, sizes }) => {
        const img = new Image()
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
        await img.decode()
        return sizes.map((n) => {
          const canvas = document.createElement('canvas')
          canvas.width = canvas.height = n
          const c = canvas.getContext('2d')
          c.imageSmoothingQuality = 'high'
          c.drawImage(img, 0, 0, n, n)
          return canvas.toDataURL('image/png').split(',')[1]
        })
      },
      { svg, sizes },
    )
    const data = images.map((s) => Buffer.from(s, 'base64'))
    const header = Buffer.alloc(6 + 16 * sizes.length)
    header.writeUInt16LE(1, 2)
    header.writeUInt16LE(sizes.length, 4)
    let offset = header.length
    sizes.forEach((n, i) => {
      const pos = 6 + i * 16
      header[pos] = header[pos + 1] = n % 256
      header.writeUInt16LE(1, pos + 4)
      header.writeUInt16LE(32, pos + 6)
      header.writeUInt32LE(data[i].length, pos + 8)
      header.writeUInt32LE(offset, pos + 12)
      offset += data[i].length
    })
    fs.writeFileSync('assets/voyager.ico', Buffer.concat([header, ...data]))
    fs.writeFileSync('tests/voyager-icon.png', data.at(-1))
    fs.writeFileSync('tests/voyager-small.png', data[0])
    fs.writeFileSync('tests/voyager-taskbar.png', data[sizes.indexOf(32)])
  } finally {
    await app.close()
  }
}
build().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
