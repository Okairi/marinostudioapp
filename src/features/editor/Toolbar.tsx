import { useTranslation } from 'react-i18next'
import { Button, MenuItem, Select, Tooltip } from '@mui/material'
import DarkMode from '@mui/icons-material/DarkMode'
import LightMode from '@mui/icons-material/LightMode'
import type { ThemeMode } from '../../app/theme/theme'
import Add from '@mui/icons-material/Add'
import ArrowUpward from '@mui/icons-material/ArrowUpward'
import FolderOpen from '@mui/icons-material/FolderOpen'
import Redo from '@mui/icons-material/Redo'
import SaveOutlined from '@mui/icons-material/SaveOutlined'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import Undo from '@mui/icons-material/Undo'
import type { Language } from '../../app/i18n'
import { Tool } from './Tool'

export function Toolbar({
  mobile,
  name,
  onNameChange,
  onNew,
  onOpen,
  onSave,
  onUndo,
  onRedo,
  onExport,
  canUndo,
  canRedo,
  canExport,
  saveStatus,
  onSettings,
  mode,
  onToggleTheme,
}: {
  mobile: boolean
  name: string
  onNameChange: (name: string) => void
  onNew: () => void
  onOpen: () => void
  onSave: () => void
  onUndo: () => void
  onRedo: () => void
  onExport: () => void
  canUndo: boolean
  canRedo: boolean
  canExport: boolean
  saveStatus: string
  onSettings: () => void
  mode: ThemeMode
  onToggleTheme: () => void
}) {
  const { t, i18n } = useTranslation()
  return (
    <header className="toolbar">
      <div className="brand"><span className="brand-mark" aria-hidden="true" />{t('brand.name')}</div>
      <div className="toolbar-group toolbar-project-actions">
        <Tool label={t('toolbar.newProject')} onClick={onNew}><Add fontSize="small" /></Tool>
        <Tool label={t('common.openProject')} onClick={onOpen}><FolderOpen fontSize="small" /></Tool>
        <Tool label={t('toolbar.saveProject')} onClick={onSave}><SaveOutlined fontSize="small" /></Tool>
      </div>
      <div className="toolbar-group toolbar-history">
        <Tool label={t('toolbar.undo')} onClick={onUndo} disabled={!canUndo}><Undo fontSize="small" /></Tool>
        <Tool label={t('toolbar.redo')} onClick={onRedo} disabled={!canRedo}><Redo fontSize="small" /></Tool>
      </div>
      <div className="project">
        <input
          aria-label={t('toolbar.projectName')}
          value={name}
          maxLength={80}
          onChange={({ target }) => onNameChange(target.value)}
          onBlur={() => onNameChange(name.trim() || t('common.untitled'))}
          onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
        />
        <span className="session" role="status"><span />{saveStatus}</span>
      </div>
      <div className="toolbar-actions">
        <Tool label={t(mode === 'dark' ? 'toolbar.light' : 'toolbar.dark')} onClick={onToggleTheme}>
          {mode === 'dark' ? <LightMode fontSize="small" /> : <DarkMode fontSize="small" />}
        </Tool>
        <Select<Language>
          className="language-select"
          size="small"
          value={i18n.resolvedLanguage === 'es' ? 'es' : 'en'}
          inputProps={{ 'aria-label': t('toolbar.language') }}
          renderValue={(language) => language.toUpperCase()}
          onChange={(event) => { void i18n.changeLanguage(event.target.value) }}
        >
          <MenuItem value="en" lang="en">English</MenuItem>
          <MenuItem value="es" lang="es">Español</MenuItem>
        </Select>
        <Tool label={t('common.workspaceSettings')} onClick={onSettings}><SettingsOutlined fontSize="small" /></Tool>
        <Tooltip title={t(canExport ? 'toolbar.exportComposition' : 'toolbar.addClips')}>
          <span><Button variant="contained" disabled={!canExport} onClick={onExport}
            aria-label={mobile ? t('common.export') : undefined} startIcon={mobile ? undefined : <ArrowUpward />}>
            {mobile ? <ArrowUpward /> : t('common.export')}
          </Button></span>
        </Tooltip>
      </div>
    </header>
  )
}
