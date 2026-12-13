const find = (selector) => document.querySelector(selector)
const all = (selector) => Array.from(document.querySelectorAll(selector))
const tracks = [
  { id: 1, title: 'Blue Hour', artist: 'Nora North', album: 'Still Air' },
  { id: 0, title: 'Solar Drift', artist: 'Aster Vale', album: 'Sundown' },
  { id: 3, title: 'Aurora', artist: 'Elio Atlas', album: 'Sundown' },
]
const audio = find('audio')
const toggle = find('#toggle')
const lang = find('#lang')
const disc = find('.disc')
const slides = all('[data-slide]')
const pictures = all('.shots a')
const copy = all('[data-id]').map((el) => [el, el.textContent])
const originally = all('[data-alt]').map((el) => [el, el.alt])
const indo = () => document.documentElement.lang === 'id'
let current = 0
function transport() {
  const active = !audio.paused
  find('.turntable').classList.toggle('playing', active)
  toggle.querySelector('use').setAttribute('href', active ? '#pause' : '#play')
  toggle.setAttribute(
    'aria-label',
    active
      ? indo()
        ? 'Jeda'
        : 'Pause'
      : indo()
        ? 'Putar cuplikan'
        : 'Play preview',
  )
}
function play() {
  audio.play().catch((error) => {
    if (error.name === 'AbortError') return
    transport()
    find('.track span').textContent = indo()
      ? 'Audio tidak tersedia'
      : 'Audio unavailable'
  })
}
function skip(step) {
  const wasPlaying = !audio.paused
  current = (current + step + tracks.length) % tracks.length
  const { id, title, artist, album } = tracks[current]
  audio.src = 'site/' + id + '.ogg'
  find('#art').src = 'site/cover' + id + '.jpg'
  find('#song').textContent = title.toUpperCase()
  find('#credits textPath').textContent = (
    artist +
    '  •  ' +
    album
  ).toUpperCase()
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
  if (wasPlaying) play()
}
audio.volume = 0.55
audio.addEventListener('play', transport)
audio.addEventListener('pause', transport)
toggle.onclick = () => (audio.paused ? play() : audio.pause())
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
