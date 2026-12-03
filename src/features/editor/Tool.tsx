import { IconButton, Tooltip } from '@mui/material'
import type { MouseEventHandler, ReactNode } from 'react'

export function Tool({
  label,
  disabled = false,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick?: MouseEventHandler<HTMLButtonElement>
  children: ReactNode
}) {
  return (
    <Tooltip title={label}>
      <span className="tool-wrap">
        <IconButton aria-label={label} disabled={disabled} onClick={onClick}>{children}</IconButton>
      </span>
    </Tooltip>
  )
}
