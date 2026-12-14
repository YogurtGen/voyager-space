const find = (selector) => document.querySelector(selector)
const all = (selector) => Array.from(document.querySelectorAll(selector))
const tracks = [
  {
    id: 1,
    title: 'Sky High',
    artist: 'Elektronomia',
    spotify: '0Id4mflvticjdKDRkyEkWZ',
    ncs: 'skyhigh',
  },
  {
    id: 0,
    title: 'Feel Good',
    artist: 'Syn Cole',
    spotify: '2yWtbIBhuwJ6GHR5X5qP4O',
    ncs: 'feelgood',
  },
  {
    id: 3,
    title: 'Heroes Tonight',
    artist: 'Janji feat. Johnning',
    spotify: '1TayNhoH7cuNwMO8F058Ei',
    ncs: 'ht',
  },
]
const panel = find('#stream')
const toggle = find('#toggle')
const lang = find('#lang')
const disc = find('.disc')
const slides = all('[data-slide]')
const pictures = all('.shots a')
const copy = all('[data-id]').map((el) => [el, el.textContent])
const originally = all('[data-alt]').map((el) => [el, el.alt])
const indo = () => document.documentElement.lang === 'id'
let current = 0
let playing = false
function transport() {
  find('.turntable').classList.toggle('playing', playing)
  toggle.querySelector('use').setAttribute('href', playing ? '#pause' : '#play')
  toggle.title = playing
    ? indo()
      ? 'Jeda'
      : 'Pause'
    : indo()
      ? 'Putar cuplikan'
      : 'Play preview'
  toggle.setAttribute('aria-label', toggle.title)
}

// Load Spotify only after a visitor requests a preview.
let controller,
  apiPromise,
  pending = false,
  playOnReady = true,
  timer
const uri = () => 'spotify:track:' + tracks[current].spotify
function loadPlayer() {
  if (!apiPromise)
    apiPromise = new Promise((resolve, reject) => {
      window.onSpotifyIframeApiReady = resolve
      const script = document.createElement('script')
      script.src = 'https://open.spotify.com/embed/iframe-api/v1'
      script.onerror = () => {
        apiPromise = null
        reject(new Error('Spotify unavailable'))
      }
      document.head.append(script)
    })
  return apiPromise
}
function waitForPlayer() {
  clearTimeout(timer)
  toggle.setAttribute('aria-busy', 'true')
  timer = setTimeout(() => {
    toggle.removeAttribute('aria-busy')
    if (!controller) {
      pending = false
      apiPromise = null
      find('#streamError').hidden = false
    }
  }, 10000)
}
function ready() {
  clearTimeout(timer)
  toggle.removeAttribute('aria-busy')
}
async function start() {
  if (toggle.hasAttribute('aria-busy')) return
  if (controller) {
    controller.togglePlay()
    return
  }
  if (pending) return
  pending = true
  panel.hidden = false
  find('#streamError').hidden = true
  waitForPlayer()
  try {
    const api = await loadPlayer()
    if (!pending) return
    api.createController(
      find('#spotify'),
      { uri: uri(), width: '100%', height: 80 },
      (player) => {
        controller = player
        pending = false
        player.addListener('ready', () => {
          ready()
          if (playOnReady) player.play()
        })
        player.addListener('playback_update', ({ data }) => {
          if (data.playingURI && data.playingURI !== uri()) return
          playing = !data.isPaused && data.position < data.duration
          if (!data.isBuffering) ready()
          transport()
        })
      },
    )
  } catch {
    pending = false
    ready()
    find('#streamError').hidden = false
  }
}
function changePreview() {
  if (!controller) return
  if (!toggle.hasAttribute('aria-busy')) playOnReady = playing
  waitForPlayer()
  playing = false
  transport()
  controller.loadUri(uri())
}
function skip(step) {
  current = (current + step + tracks.length) % tracks.length
  const { id, title, artist } = tracks[current]
  find('#song').style.fontSize = title.length > 10 ? '36px' : '54px'
  find('#art').src = 'site/cover' + id + '.jpg'
  find('#song').textContent = title.toUpperCase()
  find('#credits textPath').textContent = (artist + ' • NCS').toUpperCase()
  find('.track strong').textContent = title
  find('.track span').textContent = artist
  disc.getAnimations().forEach((anim) => {
    anim.currentTime = 0
  })
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    disc.parentElement.animate(
      [
        { opacity: 0.4, scale: '.96' },
        { opacity: 1, scale: '1' },
      ],
      { duration: 340, easing: 'ease-out' },
    )
  panel.querySelector('a').href = 'https://ncs.io/' + tracks[current].ncs
  changePreview()
}
toggle.onclick = start
find('#prev').onclick = () => skip(-1)
find('#next').onclick = () => skip(1)
find('.player').hidden = false

function showSlide(index) {
  slides.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === index))
    pictures[i].hidden = i !== index
  })
  find('.shots').dataset.caption =
    slides[index].querySelector('span').textContent
}
slides.forEach((button, index) => {
  button.onclick = () => showSlide(index)
})
function translate(locale) {
  document.documentElement.lang = locale
  const id = indo()
  copy.forEach(([el, en]) => {
    el.textContent = id ? el.dataset.id : en
  })
  originally.forEach(([el, en]) => {
    el.alt = id ? el.dataset.alt : en
  })
  lang.querySelector('span').textContent = locale.toUpperCase()
  lang.setAttribute('aria-label', id ? 'English' : 'Bahasa Indonesia')
  find('.guide').href =
    'https://github.com/YogurtGen/voyager-space/' +
    (id ? 'blob/main/docs/PANDUAN.md' : '#first-launch')
  find('#prev').setAttribute(
    'aria-label',
    id ? 'Lagu sebelumnya' : 'Previous track',
  )
  find('#next').setAttribute(
    'aria-label',
    id ? 'Lagu berikutnya' : 'Next track',
  )
  document.title = 'Voyager Space — ' + find('.download span').textContent
  showSlide(slides.findIndex((b) => b.getAttribute('aria-pressed') === 'true'))
  transport()
}
lang.onclick = () => {
  translate(indo() ? 'en' : 'id')
  try {
    localStorage.setItem('voyager-lang', document.documentElement.lang)
  } catch {}
}
lang.hidden = false
let initial = 'en'
try {
  if (localStorage.getItem('voyager-lang') === 'id') initial = 'id'
} catch {}
translate(initial)
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        entry.target.classList.add('reveal')
        observer.unobserve(entry.target)
      }
  })
  all('h2,.features button,.shots,details,footer .support').forEach((el) =>
    observer.observe(el),
  )
}
