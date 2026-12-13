const clamp = (n) => Math.max(0, Math.min(1, n))
const approach = (value, target, dt, seconds) =>
  value + (target - value) * -Math.expm1(-dt / seconds)

// Combine FFT power in Hz ranges so the motion is independent of the audio device.
function amplitude(bins, from, to) {
  let power = 0
  for (let k = from; k < to; k++) power += 10 ** (bins[k] / 10)
  return Math.sqrt(power)
}

export class Rhythm {
  low = 0
  high = 0
  kick = 0
  pulse = 0
  energy = 0
  activity = 0
  speed = 0
  angle = 0

  update(bins, hz, dt, playing) {
    const split = Math.ceil(155 / hz)
    const bass = playing
      ? amplitude(bins, Math.max(1, Math.round(33 / hz)), split)
      : 0
    const treble = playing
      ? amplitude(bins, split, Math.min(bins.length, Math.ceil(6000 / hz)))
      : 0

    // Compare the current attack with the preceding sound. Sustained notes
    // should keep the orbit moving without holding the cover at full size.
    const hit = clamp(
      (bass - this.low * 1.12 - 0.004) / (0.029 + this.low * 1.15),
    )
    const accent = clamp(
      (treble - this.high * 1.16 - 0.006) / (0.043 + this.high * 1.2),
    )
    this.low = approach(this.low, bass, dt, 0.135)
    this.high = approach(this.high, treble, dt, 0.11)
    this.kick = Math.max(hit, accent * 0.56, this.kick * Math.exp(-dt / 0.108))
    this.pulse = approach(
      this.pulse,
      this.kick,
      dt,
      this.kick > this.pulse ? 0.022 : 0.055,
    )
    const loudness = Math.hypot(bass, treble)
    const power = clamp((loudness - 0.002) / (0.14 + loudness))
    this.energy = approach(
      this.energy,
      power,
      dt,
      power > this.energy ? 0.11 : 0.35,
    )
    this.activity = approach(this.activity, this.kick, dt, 0.5)

    // Integrate speed, never multiply elapsed time by a changing speed.
    const target = playing
      ? 0.14 + 4.4 * this.energy ** 2 + 5 * this.activity + 1.6 * this.pulse
      : 0
    this.speed = approach(this.speed, target, dt, playing ? 0.15 : 0.085)
    this.angle += this.speed * dt
  }
}
