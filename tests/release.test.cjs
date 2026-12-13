const test = require('node:test')
const assert = require('node:assert/strict')
const { windowsInstaller, render } = require('../tools/site-release.cjs')
const installer = {
  name: 'Voyager-Space-Setup-2.3.11-x64.exe',
  size: 257900000,
  state: 'uploaded',
}
const release = {
  tag_name: 'v2.3.11',
  draft: false,
  prerelease: false,
  assets: [{ ...installer, name: 'source.zip' }, installer],
}
test('the website selects the stable x64 installer and reports its actual size', () => {
  assert.deepEqual(windowsInstaller(release), {
    tag: 'v2.3.11',
    size: '258 MB',
    download:
      'https://github.com/YogurtGen/voyager-space/releases/download/v2.3.11/Voyager-Space-Setup-2.3.11-x64.exe',
    notes: 'https://github.com/YogurtGen/voyager-space/releases/tag/v2.3.11',
  })
})
test('keep the GitHub fallback for drafts, previews, wrong versions or missing uploads', () => {
  for (const change of [
    { draft: true },
    { prerelease: true },
    { tag_name: 'v2.3.12' },
    { assets: [] },
    { assets: [{ ...installer, state: 'starter' }] },
    { assets: [{ ...installer, size: 0 }] },
    { assets: [{ ...installer, name: 'unrelated.exe' }] },
  ])
    assert.equal(windowsInstaller({ ...release, ...change }), null)
})
test('both download links, release notes, version and size change together in the published HTML', () => {
  const html = require('node:fs').readFileSync('docs/index.html', 'utf8')
  const result = render(html, release)
  const info = windowsInstaller(release)
  assert.equal(result.split(info.download).length - 1, 2)
  assert.equal(result.split(info.notes).length - 1, 2)
  assert.match(result, />v2\.3\.11<\/span>/)
  assert.match(result, /258 MB/)
  assert.equal(render(html, null), html)
  assert.equal(render(html, { ...release, prerelease: true }), html)
})
