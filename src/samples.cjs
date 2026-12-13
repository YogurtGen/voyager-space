const titles = [
  'Solar Drift',
  'Blue Hour',
  'Phase Shift',
  'Aurora',
  'Afterimage',
  'Night Drive',
]
const artists = [
  'Aster Vale',
  'Nora North',
  'Kairo',
  'Elio Atlas',
  'Nora North',
  'Kairo',
]
const songs = titles.map((title, i) => ({
  id: 'demo' + i,
  type: 'song',
  src: '/assets/' + i + '.ogg',
  title,
  artist: artists[i],
  album: [
    'Sundown',
    'Still Air',
    'Waveforms',
    'Sundown',
    'Still Air',
    'Waveforms',
  ][i],
  albumArtist: 'Voyager',
  genre: [
    'Ambient',
    'Ambient',
    'Electronic',
    'Ambient',
    'Downtempo',
    'Electronic',
  ][i],
  art: i,
  example: true,
  duration: 5760 / [84, 68, 109, 74, 90, 118][i] + 3,
}))
const demo = [
  ...songs,
  {
    id: 'clip',
    type: 'video',
    art: 2,
    title: 'Pulse',
    artist: 'Voyager',
    duration: 42,
    src: '/assets/pulse.webm',
    example: true,
  },
  ...songs.map((v, i) => ({
    id: 'art' + i,
    type: 'photo',
    title: v.title,
    src: '/assets/cover' + i + '.jpg',
    example: true,
    duration: 5760 / [84, 68, 109, 74, 90, 118][i] + 3,
  })),
]
module.exports = demo
