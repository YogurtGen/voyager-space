const es = require('esbuild'),
  fs = require('node:fs')
const samples = !process.env.VOYAGER_BUILD_DIR
const outdir = process.env.VOYAGER_BUILD_DIR || 'dist'
fs.mkdirSync(outdir, { recursive: true })
require('node:child_process').execFileSync(process.execPath, [
  'node_modules/@tailwindcss/cli/dist/index.mjs',
  '-i',
  'src/utilities.css',
  '-o',
  outdir + '/utilities.css',
  '--minify',
])
const base = {
  bundle: true,
  outdir,
  logLevel: 'warning',
  target: 'es2023',
  legalComments: 'linked',
}
es.buildSync({
  ...base,
  entryPoints: ['src/main.js', 'src/preload.js'],
  platform: 'node',
  external: ['electron'],
  outExtension: { '.js': '.cjs' },
})
es.buildSync({
  ...base,
  entryPoints: ['src/ui.jsx'],
  jsx: 'automatic',
  format: 'esm',
  minify: true,
  define: {
    'process.env.NODE_ENV': '"production"',
    'process.env.VOYAGER_SAMPLES': JSON.stringify(samples ? 'on' : 'off'),
    __VOYAGER_SAMPLES__: String(samples),
  },
  loader: { '.woff2': 'file' },
  splitting: true,
  external: ['/pdf.min.mjs', '/assets/*'],
})
for (const f of ['index.html']) fs.copyFileSync('src/' + f, outdir + '/' + f)
for (const font of ['dm-sans', 'space-grotesk'])
  fs.copyFileSync(
    'node_modules/@fontsource-variable/' + font + '/LICENSE',
    outdir + '/' + font + '-LICENSE.txt',
  )
for (const name of ['pdf.min.mjs', 'pdf.worker.min.mjs'])
  fs.copyFileSync('node_modules/pdfjs-dist/build/' + name, outdir + '/' + name)
fs.mkdirSync(outdir + '/assets', { recursive: true })
for (const file of samples
  ? fs.readdirSync('assets')
  : ['voyager.ico', 'voyager.svg', 'music.svg', 'stars.svg', 'horizon.svg']) {
  fs.copyFileSync('assets/' + file, outdir + '/assets/' + file)
}
fs.mkdirSync(outdir + '/bin', { recursive: true })
if (process.platform === 'win32') {
  const path = require('node:path')
  const csc = path.join(
    process.env.SystemRoot,
    'Microsoft.NET',
    'Framework64',
    'v4.0.30319',
    'csc.exe',
  )
  require('node:child_process').execFileSync(
    csc,
    [
      '/nologo',
      '/optimize+',
      '/platform:x64',
      '/reference:System.Drawing.dll',
      '/out:' + path.resolve(outdir, 'bin/WindowTracker.exe'),
      path.resolve('tools/WindowTracker.cs'),
    ],
    { windowsHide: true, stdio: 'inherit' },
  )
}
for (const file of [
  'LICENSE',
  'yt-dlp-LICENSE.txt',
  'ffmpeg.exe',
  'yt-dlp.exe',
])
  if (fs.existsSync('vendor/' + file))
    fs.copyFileSync('vendor/' + file, outdir + '/bin/' + file)
fs.mkdirSync(outdir + '/licenses', { recursive: true })
fs.copyFileSync('THIRD_PARTY.md', outdir + '/THIRD_PARTY.md')
for (const dir of Object.keys(require('../package-lock.json').packages)) {
  if (!dir.startsWith('node_modules/') || !fs.existsSync(dir)) continue
  for (const name of fs
    .readdirSync(dir)
    .filter((s) => /^license(\.\w+)?$/i.test(s))) {
    if (fs.statSync(dir + '/' + name).isFile())
      fs.copyFileSync(
        dir + '/' + name,
        outdir +
          '/licenses/' +
          dir.slice(13).replaceAll('/', '-') +
          '-' +
          name +
          '.txt',
      )
  }
}
