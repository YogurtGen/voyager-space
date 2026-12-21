const fs = require('node:fs'),
  path = require('node:path')
const { rcedit } = require('rcedit')
const product = require('../package.json').productName
async function build() {
  const base = path.dirname(require('electron'))
  const installer = process.argv.includes('--installer')
  const preview = process.argv.includes('--preview') && !installer
  fs.mkdirSync('output', { recursive: true })
  const dir = installer || preview
    ? fs.mkdtempSync(path.resolve('output', preview ? 'preview-' : 'package-'))
    : product
  if (process.argv.includes('--stage-exe')) {
    const target = path.join('output', product + '.exe')
    fs.mkdirSync('output', { recursive: true })
    fs.copyFileSync(path.join(base, 'electron.exe'), target)
    return stamp(target)
  }
  fs.mkdirSync(dir, { recursive: true })
  for (const f of fs.readdirSync(base)) {
    if (f === 'resources') continue
    fs.cpSync(
      path.join(base, f),
      path.join(dir, f === 'electron.exe' ? product + '.exe' : f),
      { recursive: true },
    )
  }
  fs.copyFileSync('THIRD_PARTY.md', path.join(dir, 'THIRD_PARTY.md'))
  fs.copyFileSync('docs/PANDUAN.md', path.join(dir, 'PANDUAN.md'))
  const app = path.join(dir, 'resources/app')
  const dist = path.join(app, 'dist')
  if (installer || preview) {
    require('./vendor.cjs').verify()
    require('node:child_process').execFileSync(
      process.execPath,
      ['tools/build.cjs'],
      {
        env: { ...process.env, VOYAGER_BUILD_DIR: dist },
        stdio: 'inherit',
      },
    )
  } else fs.cpSync('dist', dist, { recursive: true })
  const { name, productName, version, main } = require('../package.json')
  fs.writeFileSync(
    app + '/package.json',
    JSON.stringify({ name, productName, version, main }),
  )
  await stamp(path.join(dir, product + '.exe'))
  if (preview) console.log(dir)
  if (installer) require('./installer.cjs')(dir)
}
async function stamp(executable) {
  const { version } = require('../package.json')
  await rcedit(executable, {
    'version-string': {
      FileDescription: product,
      ProductName: product,
      CompanyName: product,
      OriginalFilename: product + '.exe',
    },
    'product-version': version,
    'file-version': version,
    icon: 'assets/voyager.ico',
  })
}
build().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
