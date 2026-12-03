import type { TFunction } from 'i18next'

export class LocalizedError extends Error {
  readonly key: string
  readonly values: Record<string, string | number | LocalizedError>

  constructor(
    key: string,
    values: Record<string, string | number | LocalizedError> = {},
    options?: ErrorOptions,
  ) {
    super(key, options)
    this.key = key
    this.values = values
  }
}

export function formatError(error: LocalizedError, t: TFunction): string {
  const values = Object.fromEntries(Object.entries(error.values).map(([key, value]) =>
    [key, value instanceof LocalizedError ? formatError(value, t) : value],
  ))
  return t(error.key, values)
}
