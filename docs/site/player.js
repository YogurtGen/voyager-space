const find = (selector) => document.querySelector(selector)
const all = (selector) => Array.from(document.querySelectorAll(selector))
const tracks = [
  { id: 1, title: 'Sky High', artist: 'Elektronomia', video: 'TW9d8vYrVFQ' },
  { id: 0, title: 'Feel Good', artist: 'Syn Cole', video: 'q1ULJ92aldE' },
  {
    id: 3,
    title: 'Heroes Tonight',
    artist: 'Janji feat. Johnning',
    video: '3nQNiWdeH2Q',
  },
]
const panel = find('.videoPanel')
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
  const active = !panel.hidden
  toggle
    .querySelector('use')
    .setAttribute('href', active ? '#stopVideo' : '#play')
  toggle.setAttribute('aria-expanded', String(active))
  toggle.setAttribute(
    'aria-label',
    active
      ? indo()
        ? 'Tutup video'
        : 'Close video'
      : indo()
        ? 'Putar di YouTube'
        : 'Play on YouTube',
  )
  toggle.title = toggle.getAttribute('aria-label')
}
function video(open) {
  const container = find('#ncsVideo')
  container.replaceChildren()
  panel.hidden = !open
  if (open) {
    const { artist, title, video } = tracks[current]
    const frame = document.createElement('iframe')
    frame.title = artist + ' — ' + title + ' · NoCopyrightSounds'
    frame.src =
      'https://www.youtube-nocookie.com/embed/' +
      video +
      '?autoplay=1&playsinline=1'
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
    frame.referrerPolicy = 'strict-origin-when-cross-origin'
    frame.allowFullscreen = true
    panel.querySelector('a').href = 'https://www.youtube.com/watch?v=' + video
    container.append(frame)
  }
  transport()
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
  if (!panel.hidden) video(true)
}
toggle.onclick = () => video(panel.hidden)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !panel.hidden) {
    video(false)
    toggle.focus()
  }
})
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
