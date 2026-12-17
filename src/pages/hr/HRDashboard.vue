<template>
  <q-page class="q-pa-sm hr-dashboard-page">
    <div class="row justify-between items-center q-col-gutter-sm q-mb-sm">
      <div class="col-auto">
        <h1 class="text-h4 text-weight-bold q-mt-none q-mb-none">Dashboard</h1>
      </div>
      <div class="col-12 col-sm-auto">
        <HeaderDateRangePicker
          v-model:start-date="kpiStartDate"
          v-model:end-date="kpiEndDate"
          :clearable="false"
        />
      </div>
    </div>

    <KpiCardsSkeleton
      v-if="loading && !hasLoadedOnce"
      :count="5"
      variant="dashboard"
      :has-first-card-breakdown="true"
      row-class="row q-col-gutter-sm q-mb-sm stat-cards-row"
      col-class="col-12 col-sm-6 col-md stat-card-col"
    />

    <ApplicationKpiCards
      v-else
      :total-count="kpiCardMetrics.total_count"
      :breakdown-cards="totalApplicationBreakdownCards"
      :status-cards="statusKpiCards"
      :reloading="(loading && hasLoadedOnce) || kpiReloading"
      @select="goToApplications"
    />

    <div class="row q-col-gutter-sm q-mb-sm">
      <div class="col-12 col-md-6 dashboard-panel-col">
        <HrManpowerPieChart
          class="compact-panel"
          :loading="loading"
          :current-date-label="manpowerCurrentDateLabel"
          :active-employee-count="activeEmployeeCount"
          :snapshot="manpowerCurrentSnapshot"
        />
      </div>
      <div class="col-12 col-md-6 dashboard-panel-col">
        <HrCalendarPanel class="compact-panel" />
      </div>
    </div>

    <div class="row q-col-gutter-sm q-mb-none">
      <div class="col-12 col-md-6">
        <HrLeaveTrendAreaChart
          class="compact-panel"
          :loading="loading"
          :trends="dashboardData.trends"
          :trend-year-label="trendYearLabel"
        />
      </div>

      <div class="col-12 col-md-6">
        <HrLeaveTypeLineChart
          class="compact-panel"
          :loading="loading || trendsReloading"
          :trends="dashboardData.trends"
          :selected-office="selectedTrendOffice"
          :trend-year-label="trendYearLabel"
          @update:selected-office="onTrendOfficeChange"
        />
      </div>
    </div>

  </q-page>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'
import { useHrDashboardStore } from 'stores/hr-dashboard-store'
import { useAuthStore } from 'stores/auth-store'
import { useNotificationStore } from 'stores/notification-store'
import HrCalendarPanel from 'components/hr/HrCalendarPanel.vue'
import HeaderDateRangePicker from 'src/components/common/HeaderDateRangePicker.vue'
import ApplicationKpiCards from 'src/components/common/ApplicationKpiCards.vue'
import HrManpowerPieChart from 'components/charts/HrManpowerPieChart.vue'
import HrLeaveTrendAreaChart from 'components/charts/HrLeaveTrendAreaChart.vue'
import HrLeaveTypeLineChart from 'components/charts/HrLeaveTypeLineChart.vue'
import { resolveApiErrorMessage } from 'src/utils/http-error-message'

const $q = useQuasar()
const router = useRouter()
const authStore = useAuthStore()
const notifStore = useNotificationStore()
const hrDashboardStore = useHrDashboardStore()
const PENDING_REMINDER_SESSION_PREFIX = 'lms_pending_reminder_seen:'

function emptyEmploymentBreakdown() {
  return {
    elective: 0,
    co_terminous: 0,
    regular: 0,
    casual: 0,
  }
}

function normalizeEmploymentTypeKey(value) {
  const normalized = String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[_\s]+/g, '-')

  if (!normalized) return ''
  if (normalized.includes('ELECTIVE')) return 'elective'
  if (
    normalized.includes('CO-TER') ||
    normalized.includes('CO-TERM') ||
    normalized.includes('COTER')
  )
    return 'co_terminous'
  if (normalized.includes('REGULAR')) return 'regular'
  if (normalized.includes('CASUAL')) return 'casual'
  return ''
}

function normalizeEmploymentBreakdown(source) {
  const breakdown = emptyEmploymentBreakdown()

  for (const [key, value] of Object.entries(source ?? {})) {
    const normalizedKey = normalizeEmploymentTypeKey(key)
    if (!normalizedKey) continue
    breakdown[normalizedKey] = Number(value || 0)
  }

  return breakdown
}

function emptyDashboardTrends() {
  return {
    year: new Date().getFullYear(),
    office: null,
    monthly_totals: Array.from({ length: 12 }, () => 0),
    by_leave_type: {},
    offices: [],
  }
}

function normalizeTrendBuckets(value) {
  return Array.from({ length: 12 }, (_unused, index) => {
    const parsed = Number(value?.[index] ?? 0)
    if (!Number.isFinite(parsed) || parsed <= 0) return 0
    return Math.round(parsed)
  })
}

function normalizeLeaveTypeMonthlyTrend(value) {
  if (!value || typeof value !== 'object') return {}

  return Object.entries(value).reduce((result, [rawLeaveType, buckets]) => {
    const normalizedLeaveType = String(rawLeaveType || '').trim() || 'Unknown'
    result[normalizedLeaveType] = normalizeTrendBuckets(buckets)
    return result
  }, {})
}

function normalizeDashboardTrends(value) {
  if (!value || typeof value !== 'object') return emptyDashboardTrends()

  const trendYear = Number(value.year)
  const offices = Array.isArray(value.offices)
    ? value.offices
        .filter((opt) => opt && typeof opt === 'object' && String(opt.value || '').trim() !== '')
        .map((opt) => ({
          label: String(opt.label || opt.value).trim(),
          value: String(opt.value).trim(),
        }))
    : []

  return {
    year:
      Number.isFinite(trendYear) && trendYear >= 2000
        ? Math.round(trendYear)
        : new Date().getFullYear(),
    office: typeof value.office === 'string' && value.office.trim() ? value.office.trim() : null,
    monthly_totals: normalizeTrendBuckets(value.monthly_totals),
    by_leave_type: normalizeLeaveTypeMonthlyTrend(value.by_leave_type),
    offices,
  }
}

const loading = ref(!hrDashboardStore.dashboardLoaded)
const kpiReloading = ref(false)
const trendsReloading = ref(false)
const hasLoadedOnce = ref(hrDashboardStore.dashboardLoaded)
const kpiStartDate = ref('')
const kpiEndDate = ref('')
const selectedTrendOffice = ref('ALL')
const dashboardData = ref({
  summary: {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    recalled: 0,
    by_employment_status: emptyEmploymentBreakdown(),
  },
  trends: null,
})
const activeEmployeeCount = ref(0)
const manpowerSnapshot = ref(null)
const trendYearLabel = computed(() => {
  const parsed = Number(dashboardData.value.trends?.year)
  if (!Number.isFinite(parsed) || parsed < 2000) return new Date().getFullYear()
  return Math.round(parsed)
})

function pendingReminderNotificationId() {
  return `local-pending-reminder-hr:${authStore.user?.id ?? 'unknown'}`
}

function pendingReminderSessionKey() {
  return `${PENDING_REMINDER_SESSION_PREFIX}hr:${authStore.user?.id ?? 'unknown'}`
}

function hasSeenPendingReminderDialog() {
  if (typeof sessionStorage === 'undefined') return false
  return sessionStorage.getItem(pendingReminderSessionKey()) === '1'
}

function markPendingReminderDialogSeen() {
  if (typeof sessionStorage === 'undefined') return
  sessionStorage.setItem(pendingReminderSessionKey(), '1')
}

function showPendingReminderDialog(pendingCount) {
  const noun = pendingCount === 1 ? 'application' : 'applications'

  $q.dialog({
    class: 'pending-reminder-card',
    title: 'Pending Applications',
    message: `You have ${pendingCount} pending ${noun} that need review and approval.`,
    cancel: {
      label: 'Later',
      flat: true,
      color: 'grey-7',
      class: 'pending-reminder-card__button',
    },
    ok: {
      label: 'Review',
      unelevated: true,
      color: 'primary',
      class: 'pending-reminder-card__button',
    },
    persistent: true,
  })
    .onOk(() => {
      markPendingReminderDialogSeen()
      goToApplications('pending')
    })
    .onCancel(() => {
      markPendingReminderDialogSeen()
    })
}

function syncPendingReminderNotification(pendingCount) {
  const id = pendingReminderNotificationId()
  if (pendingCount <= 0) {
    notifStore.removeLocalNotification(id)
    return
  }

  const noun = pendingCount === 1 ? 'application' : 'applications'
  notifStore.upsertLocalNotification({
    id,
    type: 'reminder',
    title: 'Pending Applications',
    message: `You have ${pendingCount} pending ${noun} that need review and approval.`,
    action_route: {
      name: 'hr-applications',
      query: { status: 'pending' },
    },
  })
}

function toIsoDate(value) {
  const rawValue = String(value || '').trim()
  if (!rawValue) return ''

  const matched = rawValue.match(/^(\d{4}-\d{2}-\d{2})/)
  if (matched) return matched[1]

  const parsedDate = new Date(rawValue)
  if (Number.isNaN(parsedDate.getTime())) return ''
  const year = parsedDate.getFullYear()
  const month = String(parsedDate.getMonth() + 1).padStart(2, '0')
  const day = String(parsedDate.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getCurrentIsoDate() {
  return toIsoDate(new Date())
}

function resolveKpiDateRange(value) {
  if (typeof value === 'string') {
    const normalizedDate = toIsoDate(value)
    if (normalizedDate) return { from: normalizedDate, to: normalizedDate }
  }

  const fromDate = toIsoDate(value?.from ?? value?.to)
  const toDate = toIsoDate(value?.to ?? value?.from)
  const today = getCurrentIsoDate()
  const resolvedFrom = fromDate || toDate || today
  const resolvedTo = toDate || fromDate || today

  return resolvedFrom <= resolvedTo
    ? { from: resolvedFrom, to: resolvedTo }
    : { from: resolvedTo, to: resolvedFrom }
}

const normalizedKpiDateRange = computed(() =>
  resolveKpiDateRange({ from: kpiStartDate.value, to: kpiEndDate.value }),
)

const kpiCardMetrics = computed(() => ({
  total_count: Math.max(Number(dashboardData.value.summary?.total || 0), 0),
  pending_count: Math.max(Number(dashboardData.value.summary?.pending || 0), 0),
  approved_count: Math.max(Number(dashboardData.value.summary?.approved || 0), 0),
  rejected_count: Math.max(Number(dashboardData.value.summary?.rejected || 0), 0),
  recalled_count: Math.max(Number(dashboardData.value.summary?.recalled || 0), 0),
}))

const manpowerCurrentDateIso = computed(() => {
  return manpowerSnapshot.value?.date || getCurrentIsoDate()
})

const manpowerCurrentDateLabel = computed(() => {
  const parsedDate = new Date(`${manpowerCurrentDateIso.value}T00:00:00`)
  return parsedDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
})

const manpowerCurrentSnapshot = computed(() => {
  const m = manpowerSnapshot.value
  const totalActive = Math.max(Number(m?.total_active ?? activeEmployeeCount.value ?? 0), 0)
  const presentCount = Math.min(Math.max(Number(m?.present?.count || 0), 0), totalActive)
  const onLeaveCount = Math.min(
    Math.max(Number(m?.on_leave?.count || 0), 0),
    Math.max(totalActive - presentCount, 0),
  )
  const absentCount = Math.max(
    Number(m?.absent?.count ?? totalActive - presentCount - onLeaveCount),
    0,
  )
  const toPct = (count) => (totalActive ? Number(((count / totalActive) * 100).toFixed(2)) : 0)
  const onLeaveBreakdown = Array.isArray(m?.on_leave?.by_type)
    ? m.on_leave.by_type
        .map((entry) => ({
          label: String(entry?.label || 'Other Leave').trim() || 'Other Leave',
          count: Math.max(Number(entry?.count || 0), 0),
        }))
        .filter((entry) => entry.count > 0)
    : []

  return {
    totalActive,
    presentCount,
    absentCount,
    onLeaveCount,
    presentPercentage: Number(m?.present?.percentage ?? toPct(presentCount)),
    absentPercentage: Number(m?.absent?.percentage ?? toPct(absentCount)),
    onLeavePercentage: Number(m?.on_leave?.percentage ?? toPct(onLeaveCount)),
    onLeaveBreakdown,
  }
})

const totalApplicationsBreakdown = computed(() => {
  if (kpiCardMetrics.value.total_count === 0) {
    return emptyEmploymentBreakdown()
  }

  return normalizeEmploymentBreakdown(dashboardData.value.summary?.by_employment_status)
})

const EMPLOYMENT_TYPE_BREAKDOWN_CARDS = [
  { key: 'elective', label: 'Elective', accent: '#8e24aa', bg: '#f3e5f5' },
  { key: 'co_terminous', label: 'Co-term', accent: '#0277bd', bg: '#e1f5fe' },
  { key: 'regular', label: 'Regular', accent: '#2e7d32', bg: '#e8f5e9' },
  { key: 'casual', label: 'Casual', accent: '#e65100', bg: '#fff3e0' },
]

const totalApplicationBreakdownCards = computed(() =>
  EMPLOYMENT_TYPE_BREAKDOWN_CARDS.map((card) => ({
    ...card,
    value: totalApplicationsBreakdown.value[card.key] ?? 0,
  })),
)

const statusKpiCards = computed(() => {
  const total = Math.max(Number(kpiCardMetrics.value.total_count || 0), 0)
  const shareOfTotal = (count) => (total > 0 ? Math.round((count / total) * 100) : 0)

  return [
    {
      key: 'pending',
      routeStatus: 'pending',
      label: 'Pending Review',
      icon: 'schedule',
      value: kpiCardMetrics.value.pending_count,
      share: shareOfTotal(kpiCardMetrics.value.pending_count),
      hint: kpiCardMetrics.value.pending_count > 5 ? 'High queue' : 'Awaiting action',
      isUrgent: kpiCardMetrics.value.pending_count > 5,
      variant: 'amber',
    },
    {
      key: 'approved',
      routeStatus: 'approved',
      label: 'Approved',
      icon: 'check_circle',
      value: kpiCardMetrics.value.approved_count,
      share: shareOfTotal(kpiCardMetrics.value.approved_count),
      hint: 'Cleared & finalized',
      isUrgent: false,
      variant: 'green',
    },
    {
      key: 'rejected',
      routeStatus: 'rejected',
      label: 'Disapproved',
      icon: 'cancel',
      value: kpiCardMetrics.value.rejected_count,
      share: shareOfTotal(kpiCardMetrics.value.rejected_count),
      hint: 'Declined',
      isUrgent: false,
      variant: 'red',
    },
    {
      key: 'recalled',
      routeStatus: 'recalled',
      label: 'Recalled',
      icon: 'history',
      value: kpiCardMetrics.value.recalled_count,
      share: shareOfTotal(kpiCardMetrics.value.recalled_count),
      hint: 'Withdrawn / returned',
      isUrgent: false,
      variant: 'slate',
    },
  ]
})

function resetKpiDateRangeToToday() {
  const today = getCurrentIsoDate()
  kpiStartDate.value = today
  kpiEndDate.value = today
}

function applyDashboardData(data) {
  const summary = data?.summary ?? {}
  const manpower = data?.manpower ?? null

  activeEmployeeCount.value = Number(manpower?.total_active || 0)
  manpowerSnapshot.value = manpower

  dashboardData.value = {
    summary: {
      total: Number(summary.total ?? 0),
      pending: Number(summary.pending ?? 0),
      approved: Number(summary.approved ?? 0),
      rejected: Number(summary.rejected ?? 0),
      recalled: Number(summary.recalled ?? 0),
      by_employment_status: normalizeEmploymentBreakdown(summary.by_employment_status),
    },
    trends:
      data?.trends && typeof data.trends === 'object'
        ? normalizeDashboardTrends(data.trends)
        : null,
  }
}

async function fetchDashboard({ force = false, kpiOnly = false, trendsOnly = false } = {}) {
  const range = normalizedKpiDateRange.value

  if (trendsOnly) {
    trendsReloading.value = true
  } else if (hasLoadedOnce.value || kpiOnly) {
    kpiReloading.value = true
  } else {
    loading.value = true
  }

  try {
    const data = await hrDashboardStore.fetchDashboard({
      from: range.from,
      to: range.to,
      office: selectedTrendOffice.value,
      force,
    })
    applyDashboardData(data)
    if (!trendsOnly) {
      maybeShowPendingReminder()
    }
  } catch (err) {
    const msg = resolveApiErrorMessage(err, 'Unable to load HR dashboard data right now.')
    $q.notify({ type: 'negative', message: msg, position: 'top' })
  } finally {
    hasLoadedOnce.value = true
    loading.value = false
    kpiReloading.value = false
    trendsReloading.value = false
  }
}

function onTrendOfficeChange(nextOffice) {
  selectedTrendOffice.value = nextOffice && String(nextOffice).trim() ? String(nextOffice).trim() : 'ALL'
  void fetchDashboard({ trendsOnly: true })
}

function goToApplications(status, extraQuery = {}) {
  const query = { ...extraQuery }
  if (status && status !== 'total') {
    query.status = status
  }
  router.push({ path: '/hr/applications', query })
}

function maybeShowPendingReminder() {
  const pendingCount = Number(kpiCardMetrics.value.pending_count || 0)
  syncPendingReminderNotification(pendingCount)
  if (pendingCount <= 0) return
  if (hasSeenPendingReminderDialog()) return
  showPendingReminderDialog(pendingCount)
}

resetKpiDateRangeToToday()
if (hrDashboardStore.dashboardLoaded && hrDashboardStore.rawDashboardData !== null) {
  applyDashboardData(hrDashboardStore.rawDashboardData)
  hasLoadedOnce.value = true
  loading.value = false
}

watch(
  () => `${normalizedKpiDateRange.value.from}|${normalizedKpiDateRange.value.to}`,
  (nextRangeKey, previousRangeKey) => {
    if (!previousRangeKey || nextRangeKey === previousRangeKey) return
    void fetchDashboard({ kpiOnly: true })
  },
)

onMounted(() => {
  void fetchDashboard()
})
</script>

<style scoped>
.hr-dashboard-page {
  min-height: auto !important;
  overflow-y: hidden;
}

.dashboard-panel-col {
  display: flex;
}

.dashboard-panel-col > * {
  width: 100%;
}

.compact-panel :deep(.q-card__section) {
  padding: 12px;
}

.pending-reminder-card {
  min-width: 360px;
  max-width: 480px;
  width: min(480px, calc(100vw - 32px));
  border-radius: 2px;
}

.pending-reminder-card__header {
  padding: 20px 24px 0;
}

.pending-reminder-card__title {
  font-weight: 700;
}

.pending-reminder-card__body {
  padding: 14px 24px 10px;
}

.pending-reminder-card__message {
  line-height: 1.5;
}

.pending-reminder-card__actions {
  gap: 10px;
  padding: 6px 24px 22px;
}

.pending-reminder-card__button {
  min-height: 44px;
  padding-inline: 18px;
}

@media (max-width: 599px) {
  .pending-reminder-card {
    min-width: 0;
    width: calc(100vw - 18px);
    max-width: calc(100vw - 18px);
    border-radius: 2px;
  }

  .pending-reminder-card__header {
    padding: 16px 18px 0;
  }

  .pending-reminder-card__icon {
    font-size: 22px !important;
  }

  .pending-reminder-card__title {
    font-size: 1rem;
    line-height: 1.2;
  }

  .pending-reminder-card__body {
    padding: 12px 18px 8px;
  }

  .pending-reminder-card__message {
    font-size: 0.92rem;
    line-height: 1.45;
  }

  .pending-reminder-card__actions {
    gap: 8px;
    padding: 2px 18px 16px;
  }

  .pending-reminder-card__button {
    min-height: 40px;
    padding-inline: 14px;
    font-size: 0.88rem;
  }

}
</style>
