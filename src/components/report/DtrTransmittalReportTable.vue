<template>
  <base-report-table
    :rows="formattedRows"
    :columns="columns"
    :loading="loading"
    :min-width="minWidth"
  />
</template>

<script setup>
import { computed } from 'vue'
import BaseReportTable from './BaseReportTable.vue'

const props = defineProps({
  rows: {
    type: Array,
    default: () => [],
  },
  employmentStatus: {
    type: String,
    default: 'ALL',
  },
  loading: {
    type: Boolean,
    default: false,
  },
  minWidth: {
    type: String,
    default: '960px',
  },
})

function formatMetric(value) {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return '0'
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)))
}

function formatChargeSummary(row) {
  if (row.layout !== 'job_order') return '—'
  return String(row.charge_display || '').trim() || 'UNASSIGNED CHARGE'
}

const formattedRows = computed(() => {
  return (Array.isArray(props.rows) ? props.rows : []).map((row) => ({
    ...row,
    id: row.rowKey ?? `${row.control_no}-${row.index}`,
    no: row.index,
    charge_summary: formatChargeSummary(row),
    days_worked_display: row.layout === 'job_order' ? formatMetric(row.days_worked) : '—',
    leave_days_display: row.layout === 'regular' ? formatMetric(row.leave_days) : '—',
    late_minutes_display: String(Number(row.late_minutes ?? 0)),
    late_times_display: row.layout === 'regular' ? String(Number(row.late_times ?? 0)) : '—',
  }))
})

const regularColumns = [
  { name: 'name', label: 'Name', field: 'name', align: 'left', sortable: true },
  { name: 'designation', label: 'Designation', field: 'designation', align: 'left', sortable: true },
  { name: 'leave_days_display', label: 'No. of Leaves', field: 'leave_days_display', align: 'left', sortable: true },
  { name: 'late_minutes_display', label: 'Number of mins. late', field: 'late_minutes_display', align: 'left', sortable: true },
  { name: 'late_times_display', label: 'No. Times of Late', field: 'late_times_display', align: 'left', sortable: true },
]

const programColumns = [
  { name: 'name', label: 'Name', field: 'name', align: 'left', sortable: true },
  { name: 'designation', label: 'Designation', field: 'designation', align: 'left', sortable: true },
  { name: 'charge_summary', label: 'Charges', field: 'charge_summary', align: 'left', sortable: true },
  { name: 'days_worked_display', label: 'Number of Days', field: 'days_worked_display', align: 'left', sortable: true },
  { name: 'late_minutes_display', label: 'Number of Minutes Late', field: 'late_minutes_display', align: 'left', sortable: true },
]

const allStatusColumns = [
  { name: 'name', label: 'Name', field: 'name', align: 'left', sortable: true },
  { name: 'employment_status_label', label: 'Status', field: 'employment_status_label', align: 'left', sortable: true },
  { name: 'designation', label: 'Designation', field: 'designation', align: 'left', sortable: true },
  { name: 'charge_summary', label: 'Charges', field: 'charge_summary', align: 'left', sortable: true },
  { name: 'days_worked_display', label: 'Number of Days', field: 'days_worked_display', align: 'left', sortable: true },
  { name: 'leave_days_display', label: 'No. of Leaves', field: 'leave_days_display', align: 'left', sortable: true },
  { name: 'late_minutes_display', label: 'Mins. Late', field: 'late_minutes_display', align: 'left', sortable: true },
  { name: 'late_times_display', label: 'Times Late', field: 'late_times_display', align: 'left', sortable: true },
]

const columns = computed(() => {
  if (['CONTRACTUAL', 'HONORARIUM'].includes(props.employmentStatus)) {
    return programColumns
  }
  if (['REGULAR', 'CASUAL', 'CO-TERMINOUS', 'ELECTIVE'].includes(props.employmentStatus)) {
    return regularColumns
  }
  return allStatusColumns
})
</script>
