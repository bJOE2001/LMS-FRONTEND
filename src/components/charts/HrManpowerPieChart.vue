<template>
  <q-card flat bordered class="manpower-card">
    <q-card-section class="manpower-card-section">
      <!-- Header -->
      <div class="manpower-header">
        <div class="manpower-header__left">
          <span class="manpower-header__icon" aria-hidden="true">
            <q-icon name="groups" size="18px" />
          </span>
          <div class="min-width-0">
            <div class="manpower-header__title">Daily Manpower</div>
            <div class="manpower-header__date">
              <q-icon name="event" size="13px" class="q-mr-xs" />
              <span class="ellipsis">Snapshot for {{ currentDateLabel || 'Today' }}</span>
            </div>
          </div>
        </div>

        <div class="manpower-total-pill">
          <span class="manpower-total-pill__label">Total Employees</span>
          <span class="manpower-total-pill__value tabular-nums">
            {{ formatCount(safeActiveEmployeeCount) }}
          </span>
        </div>
      </div>

      <!-- Content: Donut with Center Readout + Breakdown Metric Cards -->
      <div ref="chartRoot" class="manpower-body chart-loading-host">
        <div class="manpower-grid" :class="{ 'is-empty-loading': loading && !hasChartData }">
          <div class="manpower-donut-box">
            <q-no-ssr>
              <VueApexCharts
                type="donut"
                width="168"
                height="168"
                :options="manpowerChartOptions"
                :series="manpowerChartSeries"
              />
            </q-no-ssr>
            <div v-if="hasChartData" class="manpower-donut-center" aria-hidden="true">
              <span class="manpower-donut-center__value tabular-nums">
                {{ centerPresentPct }}%
              </span>
              <span class="manpower-donut-center__label">Present</span>
            </div>
          </div>

          <div class="manpower-stats">
            <div
              v-for="item in statusBreakdownItems"
              :key="item.key"
              class="manpower-stat-card"
              :class="`manpower-stat-card--${item.variant}`"
            >
              <div class="manpower-stat-card__top">
                <span class="manpower-stat-card__label-wrap">
                  <q-icon
                    :name="item.icon"
                    size="15px"
                    class="manpower-stat-card__icon"
                    aria-hidden="true"
                  />
                  <span class="manpower-stat-card__label">{{ item.label }}</span>
                </span>
                <div class="manpower-stat-card__metrics">
                  <span class="manpower-stat-card__count tabular-nums">
                    {{ formatCount(item.count) }}
                  </span>
                </div>
              </div>

              <div class="manpower-stat-card__track" aria-hidden="true">
                <div
                  class="manpower-stat-card__fill"
                  :style="{ width: `${item.pctValue}%` }"
                />
              </div>
            </div>
          </div>
        </div>

        <ChartSkeleton
          :loading="loading"
          :has-data="hasChartData"
          variant="pie"
          height="168px"
          label="Refreshing snapshot..."
        />
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import VueApexCharts from 'vue3-apexcharts'

const props = defineProps({
  currentDateLabel: {
    type: String,
    default: '',
  },
  loading: {
    type: Boolean,
    default: false,
  },
  activeEmployeeCount: {
    type: Number,
    default: 0,
  },
  snapshot: {
    type: Object,
    default: () => ({
      presentCount: 0,
      absentCount: 0,
      onLeaveCount: 0,
      presentPercentage: 0,
      absentPercentage: 0,
      onLeavePercentage: 0,
    }),
  },
})

const hasChartData = computed(() => {
  const s = props.snapshot || {}
  const sum =
    Number(s.presentCount || 0) + Number(s.absentCount || 0) + Number(s.onLeaveCount || 0)
  return Number(props.activeEmployeeCount || 0) > 0 || sum > 0
})

const chartRoot = ref(null)
let chartTitleCleanupObserver = null
const $q = useQuasar()
const isDark = computed(() => $q.dark.isActive)
const chartTextColor = computed(() => (isDark.value ? '#d7e2ef' : '#526170'))
const chartStrokeColor = computed(() => (isDark.value ? '#1b2330' : '#ffffff'))

function removeNativeChartTitleTooltip() {
  if (!chartRoot.value) return
  chartRoot.value
    .querySelectorAll('[title]')
    .forEach((node) => {
      if (String(node.getAttribute('title') || '').trim().toLowerCase() === 'chart') {
        node.removeAttribute('title')
      }
    })
  chartRoot.value
    .querySelectorAll('title')
    .forEach((node) => {
      if (String(node.textContent || '').trim().toLowerCase() === 'chart') {
        node.remove()
      }
    })
}

function syncNativeChartTitleCleanup() {
  nextTick(removeNativeChartTitleTooltip)
}

const safeActiveEmployeeCount = computed(() => Math.max(Number(props.activeEmployeeCount || 0), 0))

const normalizedSnapshot = computed(() => {
  const s = props.snapshot || {}
  const presentCount = Math.max(Number(s.presentCount || 0), 0)
  const onLeaveCount = Math.max(Number(s.onLeaveCount || 0), 0)
  const absentCount = Math.max(
    Number(s.absentCount ?? Math.max(safeActiveEmployeeCount.value - presentCount - onLeaveCount, 0)),
    0,
  )

  return {
    presentCount,
    absentCount,
    onLeaveCount,
    presentPercentage: Math.max(Number(s.presentPercentage || 0), 0),
    absentPercentage: Math.max(Number(s.absentPercentage || 0), 0),
    onLeavePercentage: Math.max(Number(s.onLeavePercentage || 0), 0),
  }
})

function clampPct(value) {
  return Math.min(Math.max(Number(value || 0), 0), 100)
}

const centerPresentPct = computed(() => {
  return clampPct(normalizedSnapshot.value.presentPercentage).toFixed(2)
})

const statusBreakdownItems = computed(() => {
  const s = normalizedSnapshot.value
  return [
    {
      key: 'present',
      label: 'Present',
      variant: 'present',
      icon: 'check_circle',
      count: s.presentCount,
      pctValue: s.presentCount > 0 ? Math.max(clampPct(s.presentPercentage), 2) : 0,
    },
    {
      key: 'absent',
      label: 'Absent',
      variant: 'absent',
      icon: 'cancel',
      count: s.absentCount,
      pctValue: s.absentCount > 0 ? Math.max(clampPct(s.absentPercentage), 2) : 0,
    },
    {
      key: 'onLeave',
      label: 'On Leave',
      variant: 'leave',
      icon: 'event_busy',
      count: s.onLeaveCount,
      pctValue: s.onLeaveCount > 0 ? Math.max(clampPct(s.onLeavePercentage), 2) : 0,
    },
  ]
})

const manpowerChartSeries = computed(() => {
  const rawSeries = [
    normalizedSnapshot.value.presentCount,
    normalizedSnapshot.value.absentCount,
    normalizedSnapshot.value.onLeaveCount,
  ]
  const total = rawSeries.reduce((sum, val) => sum + val, 0)
  const minSlice = total > 0 ? total * 0.025 : 0
  return rawSeries.map((val) => (val > 0 ? Math.max(val, minSlice) : 0))
})

function formatCount(value) {
  return Number(value || 0).toLocaleString('en-US')
}

const manpowerChartOptions = computed(() => ({
  chart: {
    id: 'hr-manpower-daily-percentage',
    type: 'donut',
    toolbar: { show: false },
    zoom: { enabled: false },
    animations: { easing: 'easeinout', speed: 450 },
    fontFamily: 'inherit',
    foreColor: chartTextColor.value,
  },
  theme: {
    mode: isDark.value ? 'dark' : 'light',
  },
  labels: ['Present', 'Absent', 'On Leave'],
  colors: ['#16a34a', '#ef4444', '#f59e0b'],
  dataLabels: {
    enabled: false,
  },
  stroke: {
    width: 1.5,
    colors: [chartStrokeColor.value],
  },
  legend: {
    show: false,
  },
  plotOptions: {
    pie: {
      expandOnClick: false,
      donut: {
        size: '70%',
        labels: {
          show: false,
        },
      },
    },
  },
  tooltip: {
    y: {
      formatter: (_countValue, options) => {
        const countByIndex = [
          normalizedSnapshot.value.presentCount,
          normalizedSnapshot.value.absentCount,
          normalizedSnapshot.value.onLeaveCount,
        ]
        const pctByIndex = [
          normalizedSnapshot.value.presentPercentage,
          normalizedSnapshot.value.absentPercentage,
          normalizedSnapshot.value.onLeavePercentage,
        ]
        const actualCount = countByIndex[options.seriesIndex] || 0
        const pct = Number(pctByIndex[options.seriesIndex] || 0).toFixed(2)
        return `${formatCount(actualCount)} (${pct}%)`
      },
    },
  },
  noData: {
    text: 'No current manpower data available.',
    style: {
      color: chartTextColor.value,
    },
  },
}))

onMounted(() => {
  syncNativeChartTitleCleanup()

  if (chartRoot.value) {
    chartTitleCleanupObserver = new MutationObserver(syncNativeChartTitleCleanup)
    chartTitleCleanupObserver.observe(chartRoot.value, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['title'],
    })
  }
})

watch([manpowerChartSeries, manpowerChartOptions, () => props.loading], syncNativeChartTitleCleanup, {
  deep: true,
})

onBeforeUnmount(() => {
  chartTitleCleanupObserver?.disconnect()
  chartTitleCleanupObserver = null
})
</script>

<style scoped>
.min-width-0 {
  min-width: 0;
}

.manpower-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 12px;
  border-color: #e2e8f0;
  background-color: #ffffff;
}

.manpower-card-section {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  padding: 14px 16px;
}

.manpower-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 10px;
  margin-bottom: 12px;
  border-bottom: 1px solid #f1f5f9;
}

.manpower-header__left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.manpower-header__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background-color: #dcfce7;
  color: #15803d;
  flex-shrink: 0;
}

.manpower-header__title {
  font-size: 0.94rem;
  font-weight: 700;
  line-height: 1.2;
  color: #0f172a;
}

.manpower-header__date {
  display: flex;
  align-items: center;
  font-size: 0.72rem;
  color: #64748b;
  margin-top: 2px;
}

.manpower-total-pill {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding: 5px 11px;
  border-radius: 8px;
  background-color: #f8fafc;
  border: 1px solid #e2e8f0;
  flex-shrink: 0;
}

.manpower-total-pill__label {
  font-size: 0.62rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
  line-height: 1.1;
}

.manpower-total-pill__value {
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.2;
}

.manpower-body {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  min-height: 170px;
}

.manpower-grid {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
}

.manpower-grid.is-empty-loading {
  opacity: 0;
}

.manpower-donut-box {
  position: relative;
  width: 168px;
  height: 168px;
  flex: 0 0 168px;
  overflow: visible;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
}

.manpower-donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 1;
}

.manpower-donut-center__value {
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.1;
  color: #0f172a;
  letter-spacing: -0.02em;
}

.manpower-donut-center__label {
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
  margin-top: 2px;
}

.manpower-stats {
  flex: 1 1 220px;
  max-width: 265px;
  min-width: 195px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.manpower-stat-card {
  --stat-accent: #16a34a;
  --stat-track-bg: #e2e8f0;

  padding: 8px 10px;
  border-radius: 9px;
  background-color: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: border-color 150ms ease, background-color 150ms ease;
}

.manpower-stat-card:hover {
  background-color: #f1f5f9;
  border-color: #cbd5e1;
}

.manpower-stat-card--absent {
  --stat-accent: #ef4444;
}

.manpower-stat-card--leave {
  --stat-accent: #f59e0b;
}

.manpower-stat-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.manpower-stat-card__label-wrap {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.manpower-stat-card__icon {
  color: var(--stat-accent);
  flex-shrink: 0;
}

.manpower-stat-card__label {
  font-size: 0.78rem;
  font-weight: 600;
  color: #334155;
}

.manpower-stat-card__metrics {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}

.manpower-stat-card__count {
  font-size: 0.9rem;
  font-weight: 800;
  line-height: 1;
  color: #0f172a;
}

.manpower-stat-card__track {
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background-color: var(--stat-track-bg);
  overflow: hidden;
}

.manpower-stat-card__fill {
  height: 100%;
  border-radius: 999px;
  background-color: var(--stat-accent);
  transition: width 350ms cubic-bezier(0.22, 1, 0.36, 1);
}

.chart-loading-host {
  position: relative;
}

.manpower-donut-box :deep(.vue-apexcharts),
.manpower-donut-box :deep(.apexcharts-canvas),
.manpower-donut-box :deep(.apexcharts-svg) {
  outline: none !important;
  box-shadow: none !important;
}

:global(body.body--dark) .manpower-card {
  background-color: var(--dm-surface, #1b2330);
  border-color: var(--dm-border, #324258);
}

:global(body.body--dark) .manpower-header {
  border-bottom-color: var(--dm-border, #324258);
}

:global(body.body--dark) .manpower-header__icon {
  background-color: rgba(34, 197, 94, 0.18);
  color: #86efac;
}

:global(body.body--dark) .manpower-header__title,
:global(body.body--dark) .manpower-total-pill__value,
:global(body.body--dark) .manpower-donut-center__value,
:global(body.body--dark) .manpower-stat-card__count {
  color: var(--dm-text-primary, #e6edf5);
}

:global(body.body--dark) .manpower-header__date,
:global(body.body--dark) .manpower-total-pill__label,
:global(body.body--dark) .manpower-donut-center__label {
  color: var(--dm-text-muted, #a4b1c2);
}

:global(body.body--dark) .manpower-stat-card__label {
  color: var(--dm-text-secondary, #cad5e4);
}

:global(body.body--dark) .manpower-total-pill,
:global(body.body--dark) .manpower-stat-card {
  background-color: var(--dm-surface-2, #212b3a);
  border-color: var(--dm-border, #324258);
}

:global(body.body--dark) .manpower-stat-card:hover {
  background-color: var(--dm-surface-3, #283446);
}

:global(body.body--dark) .manpower-stat-card__track {
  background-color: rgba(148, 163, 184, 0.18);
}

@media (max-width: 639.98px) {
  .manpower-header {
    flex-wrap: wrap;
  }

  .manpower-grid {
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }

  .manpower-stats {
    width: 100%;
    max-width: 280px;
    flex: none;
  }

  .manpower-donut-box {
    width: 168px;
    height: 168px;
    margin: 0 auto;
  }
}
</style>
