const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { version } = require('../package.json')

module.exports = function compile(payload) {
  if (process.platform !== 'win32' || process.arch !== 'x64')
    throw Error('Build on Windows x64.')
  const artifact = path.resolve(
    'output',
    'Voyager-Space-Setup-' + version + '-x64.exe',
  )
  const manifest = payload + '-remove.nsh'
  const files = [],
    dirs = []
  let bytes = 0
  for (const entry of fs.readdirSync(payload, { recursive: true })) {
    if (/[$"\r\n]/.test(entry)) throw Error('Unsupported filename ' + entry)
    const stat = fs.lstatSync(path.join(payload, entry))
    if (stat.isSymbolicLink()) throw Error('Unexpected link ' + entry)
    if (stat.isDirectory()) dirs.push(entry)
    else {
      files.push(entry)
      bytes += stat.size
    }
  }
  const lines = files.map((f) => 'Delete "$INSTDIR\\' + f + '"')
  for (const d of dirs.sort((a, b) => b.length - a.length))
    lines.push('RMDir "$INSTDIR\\' + d + '"')
  fs.writeFileSync(manifest, '\ufeff' + lines.join('\r\n') + '\r\n')
  execFileSync(
    process.env.MAKENSIS || 'makensis.exe',
    [
      '/V2',
      '/INPUTCHARSET',
      'UTF8',
      '/DAPP_VERSION=' + version,
      '/DPAYLOAD=' + payload,
      '/DARTIFACT=' + artifact,
      '/DAPP_ICON=' + path.resolve('assets/voyager.ico'),
      '/DREMOVE_LIST=' + manifest,
      '/DSIZE_KB=' + Math.ceil(bytes / 1024),
      path.resolve('installer/Voyager.nsi'),
    ],
    { windowsHide: true, stdio: 'inherit' },
  )
  console.log('Built', artifact)
}
