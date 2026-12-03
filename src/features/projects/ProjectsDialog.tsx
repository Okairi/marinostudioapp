import { useTranslation } from 'react-i18next'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, ListItemButton, ListItemText } from '@mui/material'
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined'
import { useState } from 'react'
import { Tool } from '../editor/Tool'
import type { Project } from './storage'

export function ProjectsDialog({ fullScreen, projects, onOpen, onDelete, onDemo, onClose }: {
  fullScreen: boolean
  projects: Project[]
  onOpen: (id: string) => void
  onDelete: (id: string) => void
  onDemo: () => void
  onClose: () => void
}) {
  const { t, i18n } = useTranslation()
  const [deleting, setDeleting] = useState<Project>()
  return (
    <Dialog open onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth="xs" aria-labelledby="projects-title">
      <DialogTitle id="projects-title">{t(deleting ? 'projects.deleteConfirm' : 'common.openProject')}</DialogTitle>
      <DialogContent>
        {deleting ? <p>{t('projects.deleteBody', { name: deleting.name })}</p> :
          projects.length ? <List disablePadding>
            {projects.map((project) => <ListItem key={project.id} disablePadding
              secondaryAction={<Tool label={t('projects.deleteNamed', { name: project.name })} onClick={() => setDeleting(project)}><DeleteOutlineOutlined fontSize="small" /></Tool>}>
              <ListItemButton onClick={() => onOpen(project.id)}>
                <ListItemText primary={project.name} secondary={new Date(project.updatedAt).toLocaleString(i18n.resolvedLanguage)} />
              </ListItemButton>
            </ListItem>)}
          </List> : <p>{t('projects.empty')}</p>}
      </DialogContent>
      <DialogActions>
        {deleting ? <>
          <Button onClick={() => setDeleting(undefined)}>{t('common.cancel')}</Button>
          <Button color="error" onClick={() => { onDelete(deleting.id); setDeleting(undefined) }}>{t('projects.delete')}</Button>
        </> : <>
          <Button onClick={onClose}>{t('common.close')}</Button>
          <Button variant="contained" onClick={onDemo}>{t('projects.demo')}</Button>
        </>}
      </DialogActions>
    </Dialog>
  )
}
