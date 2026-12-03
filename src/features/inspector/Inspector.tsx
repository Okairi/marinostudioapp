import { useTranslation } from 'react-i18next'
import { MenuItem, TextField } from '@mui/material'
import Tune from '@mui/icons-material/Tune'
import type { Aspect, Clip, MediaClip } from '../timeline/composition'

function NumberField({ label, value, min, max, step = 1, onCommit }: {
  label: string; value: number; min: number; max: number; step?: number; onCommit: (value: number) => void
}) {
  return <TextField key={value} label={label} type="number" size="small" defaultValue={value}
    slotProps={{ htmlInput: { min, max, step } }}
    onBlur={(event) => {
      const next = Number(event.target.value)
      if (event.target.value && Number.isFinite(next)) {
        const bounded = Math.min(max, Math.max(min, next))
        event.target.value = String(bounded)
        if (bounded !== value) onCommit(bounded)
      } else event.target.value = String(value)
    }}
    onKeyDown={(event) => { if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.target.blur() }}
  />
}

export function Inspector({ aspect, clip, onAspect, onChange, onSpeed }: {
  aspect: Aspect
  clip?: Clip
  onAspect: (aspect: Aspect) => void
  onChange: (clip: Clip) => void
  onSpeed: (clip: MediaClip, speed: number) => void
}) {
  const { t } = useTranslation()
  return (
    <section className="pane" aria-labelledby="properties-title">
      <div className="pane-heading"><h2 id="properties-title">{t('inspector.heading')}</h2><Tune fontSize="small" /></div>
      <div className="inspector-fields">
        <TextField select size="small" label={t('inspector.ratio')} value={aspect} onChange={(event) => onAspect(event.target.value as Aspect)}>
          {(['16:9', '9:16', '1:1'] as const).map((ratio) => <MenuItem key={ratio} value={ratio}>{ratio}</MenuItem>)}
        </TextField>
        {!clip && <div className="empty"><strong>{t('inspector.empty')}</strong><span>{t('inspector.emptyHelp')}</span></div>}
        {clip?.kind === 'text' && <>
          <TextField key={clip.id + clip.content} label={t('common.text')} multiline minRows={2} defaultValue={clip.content}
            slotProps={{ htmlInput: { maxLength: 500 } }}
            onBlur={(event) => { if (event.target.value !== clip.content) onChange({ ...clip, content: event.target.value }) }} />
          <NumberField label={t('inspector.size')} value={clip.size} min={1} max={40} onCommit={(size) => onChange({ ...clip, size })} />
          <TextField key={clip.id + clip.color} type="color" label={t('inspector.color')} defaultValue={clip.color}
            slotProps={{ inputLabel: { shrink: true } }} onBlur={(event) => {
              if (event.target.value !== clip.color) onChange({ ...clip, color: event.target.value })
            }} />
          <NumberField label={t('inspector.x')} value={clip.x} min={0} max={100} onCommit={(x) => onChange({ ...clip, x })} />
          <NumberField label={t('inspector.y')} value={clip.y} min={0} max={100} onCommit={(y) => onChange({ ...clip, y })} />
        </>}
        {clip && clip.kind !== 'text' && <>
          {clip.kind !== 'image' && <>
            <NumberField label={t('inspector.volume')} value={Math.round(clip.volume * 100)} min={0} max={100} onCommit={(volume) => onChange({ ...clip, volume: volume / 100 })} />
            <TextField select size="small" label={t('inspector.sound')} value={clip.muted ? 'muted' : 'on'} onChange={(event) => onChange({ ...clip, muted: event.target.value === 'muted' })}>
              <MenuItem value="on">{t('inspector.on')}</MenuItem><MenuItem value="muted">{t('inspector.muted')}</MenuItem>
            </TextField>
            <NumberField label={t('inspector.speed')} value={clip.speed} min={0.5} max={2} step={0.1} onCommit={(speed) => onSpeed(clip, speed)} />
          </>}
          {clip.kind !== 'audio' && (['brightness', 'contrast', 'saturation'] as const).map((field) => (
            <NumberField key={field} label={t('inspector.' + field)} value={Math.round(clip[field] * 100)}
              min={0} max={200} onCommit={(value) => onChange({ ...clip, [field]: value / 100 })} />
          ))}
        </>}
      </div>
    </section>
  )
}
