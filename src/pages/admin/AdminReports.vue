<template>
  <q-page class="q-pa-md reports-page">
    <!-- Page Header (matches HR ReportsMonitoring.vue) -->
    <div class="q-mb-lg">
      <div class="row items-start justify-between q-col-gutter-md">
        <div class="col-12 col-md">
          <h1 class="text-h4 text-weight-bold q-mt-none q-mb-xs">Reports</h1>
        </div>

        <div class="col-12 col-md-auto">
          <div class="row wrap q-gutter-sm justify-end items-center report-header-actions">
            <HeaderDateRangePicker
              v-model:start-date="transmittalFilters.startDate"
              v-model:end-date="transmittalFilters.endDate"
              :show-cutoff-presets="true"
              dense
              class="admin-header-date-picker"
              menu-anchor="bottom right"
              menu-self="top right"
            />
            <q-btn
              outline
              color="primary"
              icon="print"
              label="Print"
              no-caps
              @click="handlePrintReport"
            />
            <q-btn-dropdown
              unelevated
              color="primary"
              icon="file_download"
              label="Export"
              no-caps
            >
              <q-list dense>
                <q-item clickable v-close-popup @click="handleExportPdf">
                  <q-item-section avatar>
                    <q-icon name="picture_as_pdf" color="negative" />
                  </q-item-section>
                  <q-item-section>Export as PDF</q-item-section>
                </q-item>
              </q-list>
            </q-btn-dropdown>
          </div>
        </div>
      </div>
    </div>

    <!-- Report Selector and Filters Card (matches HR ReportsMonitoring.vue) -->
    <q-card flat bordered class="report-section-card q-mb-md">
      <q-card-section>
        <div class="text-subtitle1 text-weight-medium q-mb-md">Report Selector and Filters</div>

        <div class="row q-col-gutter-md">
          <div class="col-12 col-md-5">
            <q-select
              v-model="selectedReportType"
              :options="reportTypeOptions"
              option-label="label"
              option-value="value"
              emit-value
              map-options
              outlined
              dense
              label="Report Type"
            />
          </div>

          <div class="col-12 col-sm-6 col-md-3">
            <q-select
              v-model="transmittalFilters.employmentStatus"
              :options="employmentStatusOptions"
              option-label="label"
              option-value="value"
              emit-value
              map-options
              outlined
              dense
              label="Status"
            />
          </div>

          <div class="col-12 col-sm-6 col-md-4">
            <q-select
              v-model="transmittalFilters.chargeName"
              :options="chargeOptions"
              option-label="label"
              option-value="value"
              emit-value
              map-options
              outlined
              dense
              :disable="!isChargeFilterApplicable"
              label="Charges"
            />
          </div>
        </div>
      </q-card-section>
    </q-card>

    <!-- Report Content Card (matches HR ReportsMonitoring.vue) -->
    <q-card flat bordered class="report-section-card">
      <q-card-section class="row items-center q-col-gutter-md">
        <div class="col-12 col-md">
          <div class="text-h6">{{ selectedReportLabel }}</div>
          <div class="text-caption text-grey-7">
            Showing {{ filteredTransmittalRows.length }} record(s)
          </div>
        </div>
        <div class="col-12 col-md-4">
          <q-input
            v-model.trim="transmittalSearch"
            outlined
            dense
            clearable
            :debounce="250"
            label="Employee Name (search)"
            placeholder="Type employee name..."
          >
            <template #prepend>
              <q-icon name="search" />
            </template>
          </q-input>
        </div>
      </q-card-section>
      <q-separator />
      <q-card-section class="q-pa-sm report-table-card-section">
        <DtrTransmittalReportTable
          :rows="filteredTransmittalRows"
          :employment-status="transmittalFilters.employmentStatus"
          :loading="transmittalLoading"
        />
      </q-card-section>
    </q-card>

    <!-- Print Transmittal & Signatories Modal -->
    <AppDialog
      v-model="showPrintDialog"
      title="Print Transmittal & Signatories"
      header-class="bg-white text-dark"
      close-icon-color="grey-7"
      max-width="820px"
      body-class="q-pt-sm q-px-md"
      actions-class="q-pa-md q-gutter-sm"
      :loading="printingReport"
      cancel-color="grey-7"
      submit-label="Print Report"
      submit-icon="print"
      submit-color="primary"
      @submit="confirmPrintTransmittal"
    >
      <div class="row q-col-gutter-md">
        <div class="col-12">
          <q-input
            :model-value="formattedTransmittalDate"
            outlined
            dense
            readonly
            label="TRANSMITTAL DATE"
            class="cursor-pointer"
          >
            <template #append>
              <q-icon name="event" class="cursor-pointer" color="green-9" />
            </template>
            <q-popup-proxy
              anchor="bottom left"
              self="top left"
              :offset="[0, 4]"
              transition-show="scale"
              transition-hide="scale"
              class="transmittal-date-popup"
            >
              <q-date
                v-model="printConfig.transmittalDateIso"
                mask="YYYY-MM-DD"
                color="green-9"
                minimal
              >
                <div class="row items-center justify-end">
                  <q-btn v-close-popup label="Done" color="green-9" flat no-caps />
                </div>
              </q-date>
            </q-popup-proxy>
          </q-input>
        </div>
        <div class="col-12 col-md-6">
          <q-input
            v-model.trim="printConfig.preparedByName"
            outlined
            dense
            label="PREPARED BY"
          />
        </div>
        <div class="col-12 col-md-6">
          <q-input
            v-model.trim="printConfig.preparedByTitle"
            outlined
            dense
            label="POSITION"
          />
        </div>
        <div class="col-12">
          <q-checkbox
            v-model="printConfig.includeNotedBy"
            dense
            color="green-9"
            label="Include Noted By signatory"
          />
        </div>
        <div class="col-12 col-md-6">
          <q-input
            v-model.trim="printConfig.notedByName"
            outlined
            dense
            :disable="!printConfig.includeNotedBy"
            label="NOTED BY"
          />
        </div>
        <div class="col-12 col-md-6">
          <q-input
            v-model.trim="printConfig.notedByTitle"
            outlined
            dense
            :disable="!printConfig.includeNotedBy"
            label="POSITION"
          />
        </div>

        <template v-if="programChargeEdits.length > 0">
          <div class="col-12">
            <q-separator class="q-my-xs" />
            <div class="text-subtitle2 text-weight-medium q-mt-xs">
              Charges Reference (RC / AC)
            </div>
          </div>

          <div
            v-for="item in programChargeEdits"
            :key="item.charge_name"
            class="col-12"
          >
            <div class="charge-edit-box q-pa-md rounded-borders">
              <div class="row items-center justify-between q-mb-sm">
                <span class="text-caption text-weight-bold text-grey-8 font-mono">
                  {{ item.charge_name }}
                </span>
              </div>
              <div class="row q-col-gutter-sm">
                <div class="col-12">
                  <q-input
                    v-model.trim="item.program_label"
                    outlined
                    dense
                    clearable
                    label="PROGRAM"
                    placeholder="e.g. Job Order - Program Based (LBP ATM)"
                  />
                </div>
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model.trim="item.rc_code"
                    outlined
                    dense
                    label="RC"
                    placeholder="e.g. 1101-01"
                  />
                </div>
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model.trim="item.ac_code"
                    outlined
                    dense
                    label="AC"
                    placeholder="e.g. 5-02-12-030"
                  />
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </AppDialog>
  </q-page>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import AppDialog from 'src/components/common/AppDialog.vue'
import HeaderDateRangePicker from 'src/components/common/HeaderDateRangePicker.vue'
import DtrTransmittalReportTable from 'src/components/report/DtrTransmittalReportTable.vue'
import { useAttendanceStore } from 'src/stores/attendance-store'
import { openDtrTransmittalPdfTab } from 'src/utils/dtr-transmittal-pdf'

const $q = useQuasar()
const attendanceStore = useAttendanceStore()

const selectedReportType = ref('dtrTransmittal')

const reportTypeOptions = [
  { label: 'Transmittal of DTR', value: 'dtrTransmittal' },
]

const selectedReportLabel = computed(() => {
  return (
    reportTypeOptions.find((item) => item.value === selectedReportType.value)?.label ||
    'Transmittal of DTR'
  )
})

function toIsoDate(dateObj) {
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const d = String(dateObj.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getDefaultMonthRange() {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  return { startDate: toIsoDate(start), endDate: toIsoDate(end) }
}

const defaultRange = getDefaultMonthRange()

const transmittalFilters = ref({
  startDate: defaultRange.startDate,
  endDate: defaultRange.endDate,
  employmentStatus: 'ALL',
  chargeName: null,
})

const transmittalSearch = ref('')
const availableStatuses = ref([])

const employmentStatusOptions = computed(() => {
  return [
    { label: 'All Statuses', value: 'ALL' },
    ...availableStatuses.value,
  ]
})

const transmittalLoading = ref(false)
const transmittalDepartment = ref({ id: null, name: '', acronym: '' })
const transmittalPeriod = ref({ start_date: '', end_date: '', label: '' })
const transmittalSignatories = ref({
  prepared_by: { name: '', title: '' },
  noted_by: { name: '', title: '' },
})
const transmittalGroups = ref([])
const availableCharges = ref([])

const showPrintDialog = ref(false)
const printingReport = ref(false)
const programChargeEdits = ref([])

const printConfig = reactive({
  transmittalDateIso: toIsoDate(new Date()),
  preparedByName: '',
  preparedByTitle: '',
  includeNotedBy: true,
  notedByName: '',
  notedByTitle: '',
})

const formattedTransmittalDate = computed(() => {
  if (!printConfig.transmittalDateIso) return ''
  const parsed = new Date(`${printConfig.transmittalDateIso}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return printConfig.transmittalDateIso
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
})

const isChargeFilterApplicable = computed(() => {
  return ['ALL', 'CONTRACTUAL', 'HONORARIUM'].includes(transmittalFilters.value.employmentStatus)
})

const chargeOptions = computed(() => {
  return [
    { label: 'All Charges', value: null },
    ...availableCharges.value.map((name) => ({ label: name, value: name })),
  ]
})

const flattenedTransmittalRows = computed(() => {
  const rowsList = []
  let idx = 1

  for (const group of transmittalGroups.value) {
    for (const emp of group.employees || []) {
      rowsList.push({
        ...emp,
        rowKey: `${group.key}::${emp.control_no}`,
        index: idx++,
        layout: group.layout,
        employment_status_label: group.employment_status_label,
        charge_display: group.charge_name || '',
        rc_code: group.rc_code || '',
        ac_code: group.ac_code || '',
      })
    }
  }

  return rowsList
})

const filteredTransmittalRows = computed(() => {
  const q = String(transmittalSearch.value || '').trim().toLowerCase()
  const base = q
    ? flattenedTransmittalRows.value.filter((row) => {
        const name = String(row.name || '').toLowerCase()
        const designation = String(row.designation || '').toLowerCase()
        const charge = String(row.charge_display || '').toLowerCase()
        return name.includes(q) || designation.includes(q) || charge.includes(q)
      })
    : flattenedTransmittalRows.value

  return base.map((row, idx) => ({ ...row, index: idx + 1 }))
})

async function loadTransmittalReport() {
  if (!transmittalFilters.value.startDate || !transmittalFilters.value.endDate) return

  transmittalLoading.value = true
  try {
    const data = await attendanceStore.fetchAdminDtrTransmittal({
      start_date: transmittalFilters.value.startDate,
      end_date: transmittalFilters.value.endDate,
      employment_status: transmittalFilters.value.employmentStatus,
      charge_name: isChargeFilterApplicable.value ? transmittalFilters.value.chargeName : null,
    })

    transmittalDepartment.value = data.department || { id: null, name: '', acronym: '' }
    transmittalPeriod.value = data.period || { start_date: '', end_date: '', label: '' }
    transmittalSignatories.value = data.signatories || {
      prepared_by: { name: '', title: '' },
      noted_by: { name: '', title: '' },
    }
    availableStatuses.value = Array.isArray(data.available_statuses) ? data.available_statuses : []
    availableCharges.value = Array.isArray(data.available_charges) ? data.available_charges : []
    transmittalGroups.value = Array.isArray(data.groups) ? data.groups : []

    if (!printConfig.preparedByName) {
      printConfig.preparedByName = transmittalSignatories.value.prepared_by?.name || ''
      printConfig.preparedByTitle = transmittalSignatories.value.prepared_by?.title || ''
    }
    if (!printConfig.notedByName) {
      printConfig.notedByName = transmittalSignatories.value.noted_by?.name || ''
      printConfig.notedByTitle = transmittalSignatories.value.noted_by?.title || ''
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: err?.response?.data?.message || 'Failed to generate DTR transmittal report.',
    })
  } finally {
    transmittalLoading.value = false
  }
}

watch(
  () => [
    transmittalFilters.value.startDate,
    transmittalFilters.value.endDate,
    transmittalFilters.value.employmentStatus,
    transmittalFilters.value.chargeName,
  ],
  () => {
    loadTransmittalReport()
  },
  { immediate: true },
)

function buildProgramChargeEditsFromGroups() {
  const byCharge = new Map()
  for (const g of transmittalGroups.value) {
    if (g.layout !== 'job_order' || !g.charge_name) continue
    if (byCharge.has(g.charge_name)) continue
    byCharge.set(g.charge_name, {
      charge_name: g.charge_name,
      program_label: g.program_label || '',
      rc_code: g.rc_code || '',
      ac_code: g.ac_code || '',
      orig_program_label: g.program_label || '',
      orig_rc_code: g.rc_code || '',
      orig_ac_code: g.ac_code || '',
    })
  }
  return Array.from(byCharge.values())
}

function resolveGroupsForPdf(chargeOverrides = null) {
  const overrideMap = new Map()
  for (const item of chargeOverrides || []) {
    overrideMap.set(item.charge_name, item)
  }

  return transmittalGroups.value.map((g) => {
    const override = g.charge_name ? overrideMap.get(g.charge_name) : null
    return {
      ...g,
      officeName: transmittalDepartment.value.name,
      periodLabel: transmittalPeriod.value.label,
      transmittalDate: formattedTransmittalDate.value,
      includeNotedBy: printConfig.includeNotedBy,
      program_label: override ? override.program_label : g.program_label,
      rc_code: override ? override.rc_code : g.rc_code,
      ac_code: override ? override.ac_code : g.ac_code,
      preparedBy: {
        name: printConfig.preparedByName || transmittalSignatories.value.prepared_by?.name || '',
        title: printConfig.preparedByTitle || transmittalSignatories.value.prepared_by?.title || '',
      },
      notedBy: printConfig.includeNotedBy
        ? {
            name: printConfig.notedByName || transmittalSignatories.value.noted_by?.name || '',
            title: printConfig.notedByTitle || transmittalSignatories.value.noted_by?.title || '',
          }
        : { name: '', title: '' },
    }
  })
}

function handlePrintReport() {
  if (!transmittalGroups.value.length) {
    $q.notify({ type: 'warning', message: 'No records to include in the report.' })
    return
  }

  printConfig.preparedByName =
    printConfig.preparedByName || transmittalSignatories.value.prepared_by?.name || ''
  printConfig.preparedByTitle =
    printConfig.preparedByTitle || transmittalSignatories.value.prepared_by?.title || ''
  printConfig.notedByName =
    printConfig.notedByName || transmittalSignatories.value.noted_by?.name || ''
  printConfig.notedByTitle =
    printConfig.notedByTitle || transmittalSignatories.value.noted_by?.title || ''
  programChargeEdits.value = buildProgramChargeEditsFromGroups()
  showPrintDialog.value = true
}

async function confirmPrintTransmittal() {
  printingReport.value = true
  try {
    for (const item of programChargeEdits.value) {
      const changed =
        item.program_label !== item.orig_program_label ||
        item.rc_code !== item.orig_rc_code ||
        item.ac_code !== item.orig_ac_code

      if (changed) {
        const res = await attendanceStore.saveAdminDtrTransmittalReference({
          charge_name: item.charge_name,
          program_label: item.program_label,
          rc_code: item.rc_code,
          ac_code: item.ac_code,
        })
        const saved = res?.reference
        if (saved) {
          transmittalGroups.value = transmittalGroups.value.map((g) => {
            if (g.charge_name !== item.charge_name) return g
            return {
              ...g,
              reference_id: saved.id,
              has_saved_reference: true,
              program_label: saved.program_label || g.program_label,
              rc_code: saved.rc_code || '',
              ac_code: saved.ac_code || '',
            }
          })
        }
      }
    }

    const pdfGroups = resolveGroupsForPdf(programChargeEdits.value)
    await openDtrTransmittalPdfTab(pdfGroups, {
      action: 'open',
      departmentName: transmittalDepartment.value.name,
      periodLabel: transmittalPeriod.value.label,
    })
    showPrintDialog.value = false
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: err?.response?.data?.message || err?.message || 'Unable to generate PDF right now.',
    })
  } finally {
    printingReport.value = false
  }
}

async function handleExportPdf() {
  if (!transmittalGroups.value.length) {
    $q.notify({ type: 'warning', message: 'No records to export.' })
    return
  }

  try {
    const pdfGroups = resolveGroupsForPdf()
    await openDtrTransmittalPdfTab(pdfGroups, {
      action: 'download',
      departmentName: transmittalDepartment.value.name,
      periodLabel: transmittalPeriod.value.label,
    })
  } catch (err) {
    $q.notify({ type: 'negative', message: err?.message || 'Unable to export PDF right now.' })
  }
}
</script>

<style scoped>
.reports-page {
  background: #f5f7fa;
}

.report-section-card {
  border-radius: 12px;
  background: #ffffff;
}

.report-header-actions {
  width: fit-content;
  margin-left: auto;
}

.admin-header-date-picker :deep(.date-range-trigger) {
  min-width: 0;
  padding-right: 8px;
}

.report-table-card-section {
  overflow-x: hidden;
}

.report-table-card-section :deep(.report-table-container),
.report-table-card-section :deep(.q-table__container) {
  max-width: 100%;
}

.report-table-card-section :deep(.q-table__middle) {
  max-width: 100%;
  overflow-x: auto;
}

.charge-edit-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

:global(body.body--dark) .reports-page {
  background: var(--dm-bg, #0f172a);
}

:global(body.body--dark) .report-section-card {
  background: var(--dm-surface, #1b2330);
  border-color: var(--dm-border, #324258);
}

:global(body.body--dark) .charge-edit-box {
  background: var(--dm-surface-alt, #222c3c);
  border-color: var(--dm-border, #324258);
}
</style>
