import type { ReactNode } from 'react'
import { Button, Collapse, Drawer, IconButton, ListItemButton, Tooltip } from '@mui/material'
import Close from '@mui/icons-material/Close'
import PermMediaOutlined from '@mui/icons-material/PermMediaOutlined'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import TextFields from '@mui/icons-material/TextFields'
import Tune from '@mui/icons-material/Tune'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { useTranslation } from 'react-i18next'

export type WorkspaceLayout = 'desktop' | 'tablet' | 'mobile'
export type WorkspacePanel = 'media' | 'properties'

export function EditorWorkspace({ layout, panel, onPanel, onAddTitle, onSettings, media, preview, properties, timeline }: {
  layout: WorkspaceLayout
  panel?: WorkspacePanel
  onPanel: (panel?: WorkspacePanel) => void
  onAddTitle: () => void
  onSettings: () => void
  media: ReactNode
  preview: ReactNode
  properties: ReactNode
  timeline: ReactNode
}) {
  const { t } = useTranslation()
  if (layout === 'desktop') return (
    <div className="workspace">
      <nav className="sidebar" aria-label={t('editor.tools')}>
        <Tooltip title={t('media.library')} placement="right">
          <ListItemButton component="button" selected aria-label={t('media.library')} onClick={() => document.getElementById('library-title')?.focus()}>
            <PermMediaOutlined fontSize="small" /><span>{t('media.heading')}</span>
          </ListItemButton>
        </Tooltip>
        <Tooltip title={t('editor.addText')} placement="right">
          <ListItemButton component="button" onClick={onAddTitle}><TextFields fontSize="small" /><span>{t('common.text')}</span></ListItemButton>
        </Tooltip>
        <Tooltip title={t('common.workspaceSettings')} placement="right">
          <ListItemButton className="sidebar-settings" component="button" onClick={onSettings}>
            <SettingsOutlined fontSize="small" /><span>{t('common.settings')}</span>
          </ListItemButton>
        </Tooltip>
      </nav>
      <Group id="editor-rows" orientation="vertical" className="workspace-rows">
        <Panel id="upper-workspace" defaultSize="61%" minSize="220px">
          <Group id="editor-columns" orientation="horizontal">
            <Panel id="library" defaultSize="23%" minSize="160px">{media}</Panel>
            <Separator className="splitter" aria-label={t('editor.resizeMedia')} />
            <Panel id="preview" defaultSize="55%" minSize="320px">{preview}</Panel>
            <Separator className="splitter" aria-label={t('editor.resizeProperties')} />
            <Panel id="properties" defaultSize="22%" minSize="155px">{properties}</Panel>
          </Group>
        </Panel>
        <Separator className="splitter splitter-horizontal" aria-label={t('editor.resizeTimeline')} />
        <Panel id="timeline" defaultSize="39%" minSize="150px">{timeline}</Panel>
      </Group>
    </div>
  )

  function sidePanel(kind: WorkspacePanel, titleId: string, content: ReactNode) {
    const id = `workspace-${kind}`
    if (layout === 'tablet') return (
      <Collapse orientation="horizontal" in={panel === kind} id={id}>
        <div className="tablet-side-panel">{content}</div>
      </Collapse>
    )
    return (
      <Drawer anchor={kind === 'media' ? 'left' : 'right'} open={panel === kind} onClose={() => onPanel()}
        ModalProps={{ keepMounted: true }} slotProps={{ paper: { id, className: 'editor-drawer', 'aria-labelledby': titleId } }}>
        <div className="editor-drawer-actions">
          <IconButton aria-label={t('common.close')} onClick={() => onPanel()}><Close /></IconButton>
        </div>
        {content}
      </Drawer>
    )
  }

  return (
    <div className="compact-workspace">
      <nav className="compact-workspace-tools" aria-label={t('editor.tools')}>
        <Button startIcon={<PermMediaOutlined />} aria-expanded={panel === 'media'} aria-controls="workspace-media"
          variant={panel === 'media' ? 'contained' : 'text'} onClick={() => onPanel(panel === 'media' ? undefined : 'media')}>
          {t('media.heading')}
        </Button>
        <Button startIcon={<Tune />} aria-expanded={panel === 'properties'} aria-controls="workspace-properties"
          variant={panel === 'properties' ? 'contained' : 'text'} onClick={() => onPanel(panel === 'properties' ? undefined : 'properties')}>
          {t('inspector.heading')}
        </Button>
      </nav>
      <div className="compact-workspace-panels">
        <div className="compact-upper">
          {sidePanel('media', 'library-title', media)}
          <div className="compact-preview">{preview}</div>
          {sidePanel('properties', 'properties-title', properties)}
        </div>
        <div className="compact-timeline">{timeline}</div>
      </div>
    </div>
  )
}
