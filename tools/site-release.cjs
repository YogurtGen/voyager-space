// Both links point to GitHub's latest release until an installer is verified.
const project = 'YogurtGen/voyager-space'
function windowsInstaller(release) {
  if (!release || release.draft !== false || release.prerelease !== false)
    return null
  const tag = release.tag_name
  if (!/^v?\d+\.\d+\.\d+$/.test(tag) || !Array.isArray(release.assets))
    return null
  const expected = 'Voyager-Space-Setup-' + tag.replace(/^v/, '') + '-x64.exe'
  const file = release.assets.find(
    (a) =>
      a.name === expected &&
      a.state === 'uploaded' &&
      Number.isSafeInteger(a.size) &&
      a.size > 0,
  )
  if (!file) return null
  const base = 'https://github.com/' + project + '/releases/'
  return {
    tag,
    download: base + 'download/' + tag + '/' + file.name,
    notes: base + 'tag/' + tag,
    size: Math.max(1, Math.round(file.size / 1000000)) + ' MB',
  }
}

const fs = require('node:fs')
function render(html, release) {
  const info = windowsInstaller(release)
  if (!info) return html
  const latest = 'https://github.com/' + project + '/releases/latest'
  const output = html
    .replace(/(class="download"\s+href=")[^"]+"/g, '$1' + info.download + '"')
    .replaceAll(latest, info.notes)
    .replace(
      /<span id="version"[^>]*>[^<]*<\/span>/,
      '<span id="version">' + info.tag + '</span>',
    )
    .replace(
      '<span id="size"></span>',
      '<span id="size"> · ' + info.size + '</span>',
    )
  if (
    output.split(info.download).length !== 3 ||
    !output.includes(info.size) ||
    !output.includes('>' + info.tag + '</span>')
  )
    throw Error('Unexpected download page template')
  return output
}

async function build() {
  const headers = { Accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN)
    headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN
  const response = await fetch(
    'https://api.github.com/repos/' + project + '/releases/latest',
    { headers, signal: AbortSignal.timeout(20000) },
  )
  if (!response.ok && response.status !== 404)
    throw Error('GitHub release lookup failed with HTTP ' + response.status)
  const release = response.ok ? await response.json() : null
  const html = render(fs.readFileSync('docs/index.html', 'utf8'), release)
  fs.cpSync('docs', 'output/pages', { recursive: true })
  fs.writeFileSync('output/pages/index.html', html)
  console.log(
    'Download page:',
    windowsInstaller(release) || 'GitHub release page',
  )
}
if (require.main === module)
  build().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
module.exports = { windowsInstaller, render }
