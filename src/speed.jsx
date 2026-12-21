import { useId, useRef, useEffect } from 'react'
import { ChevronDown, Gauge, RotateCcw } from 'lucide-react'
import { renderVideo } from './frame-renderer.js'

const presets = Array.from({ length: 12 }, (_, i) => (i + 1) / 4)
export function SpeedControl({ speed, change, video, cfg, pref, t }) {
  const id = useId()
  const menu = useRef(null)
  const label = t('Playback speed', 'Kecepatan putar')
  const keep = !!cfg.keepSlowPitch
  const smooth = cfg.smoothVideo !== false
  return (
    <>
      <button
        type="button"
        className="rateTrigger"
        popoverTarget={id}
        aria-label={t('Speed', 'Kecepatan')}
        title={label}
        data-adjusted={speed !== 1}
      >
        {speed}× <ChevronDown size={15} />
      </button>
      <section
        id={id}
        popover="auto"
        ref={menu}
        className="rateMenu"
        aria-label={label}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
            e.stopPropagation()
        }}
      >
        <header>
          <Gauge size={17} />
          {label}
          <output>{speed}×</output>
          <button
            type="button"
            title={t('Reset to 1×', 'Kembali ke 1×')}
            onClick={() => change(1)}
            disabled={speed === 1}
          >
            <RotateCcw size={15} />
          </button>
        </header>
        <input
          aria-label={label}
          aria-valuetext={speed + '×'}
          type="range"
          min="0.25"
          max="3"
          step="0.05"
          value={speed}
          style={{ '--rate': ((speed - 0.25) / 2.75) * 100 + '%' }}
          onChange={(e) => change(e.target.valueAsNumber)}
        />
        <div className="rateGrid">
          {presets.map((rate) => (
            <button
              key={rate}
              type="button"
              aria-pressed={rate === speed}
              onClick={() => {
                change(rate)
                menu.current.hidePopover()
              }}
            >
              {rate}×
            </button>
          ))}
        </div>
        <label>
          <div>
            {t('Keep pitch when slowed', 'Pertahankan nada saat lambat')}
            <small>
              {keep
                ? t('Keeps the original key', 'Nada tetap seperti aslinya')
                : t('Pitch drops with speed', 'Nada turun mengikuti tempo')}
            </small>
          </div>
          <input
            type="checkbox"
            role="switch"
            checked={keep}
            onChange={(e) => pref({ keepSlowPitch: e.target.checked })}
          />
        </label>
        {video && (
          <label>
            <div>
              {t('Smooth slow motion', 'Perhalus gerak lambat')}
              <small>Optical flow · {t('Below 1×', 'Di bawah 1×')}</small>
            </div>
            <input
              type="checkbox"
              role="switch"
              checked={smooth}
              onChange={(e) => pref({ smoothVideo: e.target.checked })}
            />
          </label>
        )}
      </section>
    </>
  )
}

export function SlowFrames({ source }) {
  const canvas = useRef()
  useEffect(() => renderVideo(canvas.current, source.current, true), [source])
  return (
    <canvas ref={canvas} className="frameBlend" hidden aria-hidden="true" />
  )
}
