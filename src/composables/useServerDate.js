import { ref } from 'vue'
import { api } from 'boot/axios'
import { formatPhIsoDate, getPhTodayDate, getPhYmdParts } from 'src/utils/ph-date'

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const serverTodayIso = ref(formatPhIsoDate(Date.now()))
let inFlightSync = null

function resolveIsoDateFromPayload(data) {
  const candidates = [data?.today, data?.server_date, data?.timestamp]

  for (const candidate of candidates) {
    const resolved = formatPhIsoDate(candidate)
    if (ISO_DATE_PATTERN.test(resolved)) {
      return resolved
    }
  }

  return ''
}

function getServerTodayDate() {
  const parts = getPhYmdParts(serverTodayIso.value)
  if (!parts) {
    return getPhTodayDate()
  }

  return new Date(parts.year, parts.month - 1, parts.day)
}

async function syncServerToday() {
  if (inFlightSync) {
    return inFlightSync
  }

  inFlightSync = (async () => {
    try {
      const { data } = await api.get('/ping')
      const resolved = resolveIsoDateFromPayload(data)
      if (resolved) {
        serverTodayIso.value = resolved
      }
    } catch {
      const fallback = formatPhIsoDate(Date.now())
      if (ISO_DATE_PATTERN.test(fallback) && !ISO_DATE_PATTERN.test(serverTodayIso.value)) {
        serverTodayIso.value = fallback
      }
    } finally {
      inFlightSync = null
    }

    return serverTodayIso.value
  })()

  return inFlightSync
}

export function useServerDate() {
  return {
    serverTodayIso,
    syncServerToday,
    getServerTodayDate,
  }
}
