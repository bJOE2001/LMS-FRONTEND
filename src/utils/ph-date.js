export const PH_TIME_ZONE = 'Asia/Manila'

const DATE_ONLY_PATTERN = /^(\d{4})[-/](\d{2})[-/](\d{2})$/
const NAIVE_DATE_TIME_PATTERN =
  /^(\d{4})[-/](\d{2})[-/](\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/

const phYmdFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: PH_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function getPhYmdPartsFromInstant(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null

  const parts = phYmdFormatter.formatToParts(date)
  const year = Number(parts.find((part) => part.type === 'year')?.value)
  const month = Number(parts.find((part) => part.type === 'month')?.value)
  const day = Number(parts.find((part) => part.type === 'day')?.value)

  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return null
  }

  return { year, month, day }
}

export function getPhYmdParts(value) {
  if (value === null || value === undefined || value === '') return null

  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return null

    const dateOnlyMatch = trimmed.match(DATE_ONLY_PATTERN)
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1])
      const month = Number(dateOnlyMatch[2])
      const day = Number(dateOnlyMatch[3])
      if (month < 1 || month > 12 || day < 1 || day > 31) return null
      return { year, month, day }
    }

    const naiveDateTimeMatch = trimmed.match(NAIVE_DATE_TIME_PATTERN)
    if (naiveDateTimeMatch) {
      const normalized = `${naiveDateTimeMatch[1]}-${naiveDateTimeMatch[2]}-${naiveDateTimeMatch[3]}T${naiveDateTimeMatch[4]}:${naiveDateTimeMatch[5]}:${naiveDateTimeMatch[6] || '00'}+08:00`
      return getPhYmdPartsFromInstant(new Date(normalized))
    }

    return getPhYmdPartsFromInstant(new Date(trimmed))
  }

  if (value instanceof Date) {
    return getPhYmdPartsFromInstant(value)
  }

  return getPhYmdPartsFromInstant(new Date(value))
}

export function formatPhIsoDate(value = Date.now()) {
  const parts = getPhYmdParts(value)
  if (!parts) return ''

  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
}

export function getPhTodayDate() {
  const parts = getPhYmdParts(Date.now())
  if (!parts) {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  }

  return new Date(parts.year, parts.month - 1, parts.day)
}

export function formatPhDate(
  value,
  options = { year: 'numeric', month: 'short', day: 'numeric' },
) {
  const parts = getPhYmdParts(value)
  if (!parts) return ''

  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).toLocaleDateString('en-US', {
    ...options,
    timeZone: 'UTC',
  })
}

export function formatPhDateLong(value) {
  return formatPhDate(value, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}
