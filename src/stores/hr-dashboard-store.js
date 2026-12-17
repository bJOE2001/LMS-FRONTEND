import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from 'src/boot/axios'

export const useHrDashboardStore = defineStore('hrDashboard', () => {
  // ─── Dashboard State ───────────────────────────────────────────────
  const loading = ref(false)
  const dashboardLoaded = ref(false)
  const rawDashboardData = ref(null)
  const activeEmployeeCount = ref(0)
  const dashboardData = ref({
    summary: {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
      recalled: 0,
      by_employment_status: { elective: 0, co_terminous: 0, regular: 0, casual: 0 },
    },
    trends: null,
  })

  // ─── Departments State ─────────────────────────────────────────────
  const loadingDepts = ref(false)
  const departmentsLoaded = ref(false)
  const departments = ref([])
  const allDepartmentOptions = ref([])

  // ─── Calendar Leaves State ─────────────────────────────────────────
  const calendarLoading = ref(false)
  const calendarLeaves = ref([])
  const calendarCache = ref({}) // key -> leaves array

  const dashboardCache = ref({})
  const activeDashboardPromises = new Map()
  let activeDepartmentsPromise = null
  let activeCalendarPromise = null
  let activeCalendarKey = ''

  // ─── Actions ───────────────────────────────────────────────────────

  /**
   * Fetch HR Dashboard overview & metrics (optionally scoped by KPI date range and trend office).
   */
  async function fetchDashboard(options = {}) {
    const normalizedOptions = typeof options === 'boolean' ? { force: options } : (options ?? {})
    const force = Boolean(normalizedOptions.force)
    const from = typeof normalizedOptions.from === 'string' ? normalizedOptions.from.trim() : ''
    const to = typeof normalizedOptions.to === 'string' ? normalizedOptions.to.trim() : ''
    const rawOffice = typeof normalizedOptions.office === 'string' ? normalizedOptions.office.trim() : ''
    const office = rawOffice && rawOffice !== 'ALL' ? rawOffice : ''
    const cacheKey = `${from || 'ALL'}_${to || 'ALL'}_${office || 'ALL'}`

    if (!force && dashboardCache.value[cacheKey]) {
      rawDashboardData.value = dashboardCache.value[cacheKey]
      dashboardLoaded.value = true
      return dashboardCache.value[cacheKey]
    }
    if (!force && activeDashboardPromises.has(cacheKey)) {
      return activeDashboardPromises.get(cacheKey)
    }

    loading.value = true

    const requestPromise = (async () => {
      try {
        const params = {}
        if (from) params.from = from
        if (to) params.to = to
        if (office) params.office = office

        const { data } = await api.get('/hr/dashboard', { params })
        dashboardCache.value[cacheKey] = data
        rawDashboardData.value = data
        dashboardLoaded.value = true
        return data
      } catch (err) {
        console.error('HrDashboardStore: Failed to fetch dashboard data', err)
        throw err
      } finally {
        loading.value = false
        activeDashboardPromises.delete(cacheKey)
      }
    })()

    activeDashboardPromises.set(cacheKey, requestPromise)
    return requestPromise
  }

  /**
   * Fetch list of active departments for filter options
   */
  async function fetchDepartments(force = false) {
    if (!force && departmentsLoaded.value && allDepartmentOptions.value.length > 0) {
      return allDepartmentOptions.value
    }
    if (!force && activeDepartmentsPromise) {
      return activeDepartmentsPromise
    }

    loadingDepts.value = true

    activeDepartmentsPromise = (async () => {
      try {
        const { data } = await api.get('/departments')
        const depts = data.departments ?? data ?? []
        departments.value = depts
        allDepartmentOptions.value = depts.map((d) => ({
          label: typeof d === 'string' ? d : d.name,
          value: typeof d === 'string' ? d : d.name,
        }))
        departmentsLoaded.value = true
        return allDepartmentOptions.value
      } catch (err) {
        console.error('HrDashboardStore: Failed to fetch departments', err)
        allDepartmentOptions.value = []
        departments.value = []
        throw err
      } finally {
        loadingDepts.value = false
        activeDepartmentsPromise = null
      }
    })()

    return activeDepartmentsPromise
  }

  /**
   * Fetch monthly leaves for calendar panel
   */
  async function fetchCalendarLeaves({ year, month, department = null }, force = false) {
    const key = `${year}_${month}_${department || 'ALL'}`

    if (!force && calendarCache.value[key]) {
      calendarLeaves.value = calendarCache.value[key]
      return calendarCache.value[key]
    }

    if (!force && activeCalendarPromise && activeCalendarKey === key) {
      return activeCalendarPromise
    }

    calendarLoading.value = true
    activeCalendarKey = key

    activeCalendarPromise = (async () => {
      try {
        const params = { year, month }
        if (department) {
          params.department = department
        }
        const { data } = await api.get('/hr/calendar', { params })
        const leaves = data.leaves ?? []
        calendarLeaves.value = leaves
        calendarCache.value[key] = leaves
        return leaves
      } catch (err) {
        console.error('HrDashboardStore: Failed to fetch calendar leaves', err)
        calendarLeaves.value = []
        throw err
      } finally {
        calendarLoading.value = false
        activeCalendarPromise = null
        activeCalendarKey = ''
      }
    })()

    return activeCalendarPromise
  }

  function reset() {
    dashboardLoaded.value = false
    rawDashboardData.value = null
    dashboardCache.value = {}
    activeDashboardPromises.clear()
    activeEmployeeCount.value = 0
    departmentsLoaded.value = false
    departments.value = []
    allDepartmentOptions.value = []
    calendarLeaves.value = []
    calendarCache.value = {}
  }

  return {
    // Dashboard
    loading,
    dashboardLoaded,
    rawDashboardData,
    dashboardData,
    activeEmployeeCount,
    fetchDashboard,

    // Departments
    loadingDepts,
    departmentsLoaded,
    departments,
    allDepartmentOptions,
    fetchDepartments,

    // Calendar
    calendarLoading,
    calendarLeaves,
    calendarCache,
    fetchCalendarLeaves,
    reset,
  }
})

