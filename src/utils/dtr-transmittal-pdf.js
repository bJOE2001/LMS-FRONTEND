import pdfMake from 'pdfmake/build/pdfmake.js'
import pdfFonts from 'pdfmake/build/vfs_fonts.js'
import { openPdfLoadingTab } from 'src/utils/pdf-loading-tab'

pdfMake.vfs = pdfFonts.pdfMake?.vfs || pdfFonts

const HEADER_BAR_COLOR = '#0f6b3a'

function normalizeText(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatMetricNumber(value) {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return '0'
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)))
}

function toBase64(url) {
  return fetch(url)
    .then((response) => response.blob())
    .then(
      (blob) =>
        new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onloadend = () => resolve(reader.result)
          reader.onerror = reject
          reader.readAsDataURL(blob)
        }),
    )
}

function buildHeaderBlock(logoBase64, departmentName) {
  const compactHeaderBarHeight = 16
  const compactSmallBarTopOffset = 31
  const compactHeaderTextLeftInset = 6
  const compactHeaderTextSize = 8.5
  const compactOfficeBandPaddingTop = Math.max(
    0,
    Math.floor((compactHeaderBarHeight - compactHeaderTextSize) / 2),
  )

  const officeTitle = normalizeText(departmentName || 'CITY GOVERNMENT OF TAGUM').toUpperCase()

  return {
    columns: [
      {
        width: 24,
        margin: [0, compactSmallBarTopOffset, 6, 0],
        canvas: [
          { type: 'rect', x: 0, y: 0, w: 20, h: compactHeaderBarHeight, color: HEADER_BAR_COLOR },
        ],
      },
      logoBase64
        ? { width: 68, image: logoBase64, fit: [64, 64], margin: [0, -2, 6, 0] }
        : { width: 70, text: '' },
      {
        width: '*',
        stack: [
          {
            text: 'REPUBLIC OF THE PHILIPPINES',
            fontSize: 6.5,
            margin: [compactHeaderTextLeftInset, 0, 0, 0],
          },
          {
            text: 'PROVINCE OF DAVAO DEL NORTE',
            fontSize: 6.5,
            margin: [compactHeaderTextLeftInset, 0, 0, 0],
          },
          {
            text: 'CITY OF TAGUM',
            fontSize: 13,
            bold: true,
            margin: [compactHeaderTextLeftInset, 0, 0, 0],
          },
          {
            table: {
              widths: ['*'],
              heights: [compactHeaderBarHeight],
              body: [
                [
                  {
                    text: officeTitle,
                    color: '#ffffff',
                    bold: true,
                    alignment: 'left',
                    fontSize: compactHeaderTextSize,
                    fillColor: HEADER_BAR_COLOR,
                    margin: [compactHeaderTextLeftInset, compactOfficeBandPaddingTop, 4, 0],
                  },
                ],
              ],
            },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingLeft: () => 0,
              paddingRight: () => 0,
              paddingTop: () => 0,
              paddingBottom: () => 0,
            },
            margin: [0, 1, 0, 0],
          },
        ],
      },
    ],
    columnGap: 0,
    margin: [0, 0, 0, 12],
  }
}

function buildMetadataSection(group, context) {
  const isJobOrder = group.layout === 'job_order'
  const periodLabel = normalizeText(group.periodLabel || context.periodLabel || '')

  if (isJobOrder) {
    const chargeLabel = normalizeText(group.charge_name || '')
    const rcCode = normalizeText(group.rc_code || '')
    const acCode = normalizeText(group.ac_code || '')
    const programLabel = normalizeText(group.program_label || '')

    const chargesStack = [{ text: chargeLabel || '—', fontSize: 9.5 }]
    if (rcCode) {
      chargesStack.push({ text: `RC - ${rcCode}`, bold: true, fontSize: 9.5, margin: [0, 1, 0, 0] })
    }
    if (acCode) {
      chargesStack.push({ text: `AC - ${acCode}`, bold: true, fontSize: 9.5, margin: [0, 1, 0, 0] })
    }

    return {
      table: {
        widths: [105, '*'],
        body: [
          [
            { text: 'PROGRAM:', bold: true, fontSize: 9.5 },
            { text: programLabel || ' ', bold: true, fontSize: 9.5 },
          ],
          [
            { text: 'Period Covered:', bold: true, fontSize: 9.5 },
            { text: periodLabel, fontSize: 9.5 },
          ],
          [
            { text: 'Charges:', bold: true, fontSize: 9.5 },
            { stack: chargesStack },
          ],
        ],
      },
      layout: {
        hLineWidth: () => 0,
        vLineWidth: () => 0,
        paddingLeft: () => 0,
        paddingRight: () => 4,
        paddingTop: () => 1.5,
        paddingBottom: () => 1.5,
      },
      margin: [0, 0, 0, 10],
    }
  }

  const officeName = normalizeText(group.officeName || context.departmentName || '')
  const statusLabel = normalizeText(group.employment_status_label || group.employment_status || '')
  const personnelCount = String(group.personnel_count ?? group.employees?.length ?? 0)

  return {
    table: {
      widths: [120, '*'],
      body: [
        [
          { text: 'OFFICE:', bold: true, fontSize: 9.5 },
          { text: officeName, bold: true, fontSize: 9.5 },
        ],
        [
          { text: 'EMPLOYMENT STATUS:', bold: true, fontSize: 9.5 },
          { text: statusLabel, fontSize: 9.5 },
        ],
        [
          { text: 'Period Covered:', bold: true, fontSize: 9.5 },
          { text: periodLabel, bold: true, fontSize: 9.5 },
        ],
        [
          { text: 'No. of Personnel:', bold: true, fontSize: 9.5 },
          { text: personnelCount, fontSize: 9.5 },
        ],
      ],
    },
    layout: {
      hLineWidth: () => 0,
      vLineWidth: () => 0,
      paddingLeft: () => 0,
      paddingRight: () => 4,
      paddingTop: () => 1.5,
      paddingBottom: () => 1.5,
    },
    margin: [0, 0, 0, 10],
  }
}

function buildPersonnelTable(group) {
  const employees = Array.isArray(group.employees) ? group.employees : []
  const isJobOrder = group.layout === 'job_order'

  const headerStyle = {
    bold: true,
    fontSize: 9,
    alignment: 'center',
    fillColor: '#f8fafc',
    color: '#0f172a',
  }

  if (isJobOrder) {
    const body = [
      [
        { text: '', ...headerStyle },
        { text: 'Name', ...headerStyle, margin: [0, 5, 0, 0] },
        { text: 'Designation', ...headerStyle, margin: [0, 5, 0, 0] },
        { text: 'Number\nof Days', ...headerStyle },
        { text: 'Number of\nMinutes Late', ...headerStyle },
      ],
      ...employees.map((emp, idx) => [
        { text: `${idx + 1}.`, fontSize: 9, alignment: 'left' },
        { text: normalizeText(emp.name), fontSize: 9, alignment: 'left' },
        { text: normalizeText(emp.designation), fontSize: 9, alignment: 'center' },
        { text: formatMetricNumber(emp.days_worked), fontSize: 9, alignment: 'center' },
        { text: String(Number(emp.late_minutes ?? 0)), fontSize: 9, alignment: 'center' },
      ]),
    ]

    return {
      table: {
        headerRows: 1,
        widths: [16, '*', 145, 56, 68],
        body,
      },
      layout: {
        hLineWidth: () => 0.6,
        vLineWidth: () => 0.6,
        hLineColor: () => '#475569',
        vLineColor: () => '#475569',
        paddingLeft: (i) => (i === 0 ? 4 : 6),
        paddingRight: (i) => (i === 0 ? 4 : 6),
        paddingTop: () => 4,
        paddingBottom: () => 4,
      },
      margin: [0, 0, 0, 26],
    }
  }

  const body = [
    [
      { text: '', ...headerStyle },
      { text: 'Name', ...headerStyle, margin: [0, 5, 0, 0] },
      { text: 'Designation', ...headerStyle, margin: [0, 5, 0, 0] },
      { text: 'No. of\nLeaves', ...headerStyle },
      { text: 'Number of\nmins. late', ...headerStyle },
      { text: 'No. Times of\nLate', ...headerStyle },
    ],
    ...employees.map((emp, idx) => [
      { text: `${idx + 1}.`, fontSize: 9, alignment: 'left' },
      { text: normalizeText(emp.name), fontSize: 9, alignment: 'left' },
      { text: normalizeText(emp.designation), fontSize: 9, alignment: 'center' },
      { text: formatMetricNumber(emp.leave_days), fontSize: 9, alignment: 'center' },
      { text: String(Number(emp.late_minutes ?? 0)), fontSize: 9, alignment: 'center' },
      { text: String(Number(emp.late_times ?? 0)), fontSize: 9, alignment: 'center' },
    ]),
  ]

  return {
    table: {
      headerRows: 1,
      widths: [16, '*', 115, 58, 72, 62],
      body,
    },
    layout: {
      hLineWidth: () => 0.6,
      vLineWidth: () => 0.6,
      hLineColor: () => '#475569',
      vLineColor: () => '#475569',
      paddingLeft: (i) => (i === 0 ? 4 : 6),
      paddingRight: (i) => (i === 0 ? 4 : 6),
      paddingTop: () => 4,
      paddingBottom: () => 4,
    },
    margin: [0, 0, 0, 26],
  }
}

function buildSignatoriesBlock(group, context) {
  const preparedBy = group.preparedBy || context.preparedBy || {}
  const notedBy = group.notedBy || context.notedBy || {}

  const preparedName = normalizeText(preparedBy.name || '').toUpperCase()
  const preparedTitle = normalizeText(preparedBy.title || '')
  const notedName = normalizeText(notedBy.name || '').toUpperCase()
  const notedTitle = normalizeText(notedBy.title || '')

  const showNoted = group.includeNotedBy !== false && (group.layout !== 'job_order' || Boolean(notedName))

  const leftStack = [
    { text: 'Prepared by:', fontSize: 9.5, margin: [0, 0, 0, 22] },
    { text: preparedName || ' ', bold: true, fontSize: 9.5 },
  ]
  if (preparedTitle) {
    leftStack.push({ text: preparedTitle, fontSize: 9 })
  }

  const rightStack = showNoted
    ? [
        { text: 'Noted by:', fontSize: 9.5, margin: [0, 0, 0, 22] },
        { text: notedName || ' ', bold: true, fontSize: 9.5 },
        ...(notedTitle ? [{ text: notedTitle, fontSize: 9 }] : []),
      ]
    : []

  return {
    columns: [
      { width: '52%', stack: leftStack },
      { width: '48%', stack: rightStack },
    ],
    margin: [0, 4, 0, 0],
  }
}

function buildGroupContent(group, context, logoBase64, isLast) {
  const transmittalDate = normalizeText(group.transmittalDate || context.transmittalDate || '')

  const items = [
    buildHeaderBlock(logoBase64, group.officeName || context.departmentName),
    {
      text: transmittalDate || ' ',
      fontSize: 9.5,
      margin: [0, 0, 0, 12],
    },
    {
      text: 'Transmittal of DTR',
      bold: true,
      fontSize: 12,
      alignment: 'center',
      margin: [0, 0, 0, 14],
    },
    buildMetadataSection(group, context),
    buildPersonnelTable(group),
    buildSignatoriesBlock(group, context),
  ]

  if (!isLast) {
    items.push({ text: '', pageBreak: 'after' })
  }

  return items
}

/**
 * Open generated DTR Transmittal PDF (one sheet per group) in a new browser tab or download/print.
 */
export async function openDtrTransmittalPdfTab(groups = [], options = {}) {
  const normalizedGroups = Array.isArray(groups) ? groups.filter((g) => g && Array.isArray(g.employees)) : []
  if (normalizedGroups.length === 0) {
    throw new Error('No transmittal groups available to generate PDF.')
  }

  const action = options.action || 'open'
  const targetWin =
    action === 'open'
      ? options.targetWindow || openPdfLoadingTab('Transmittal of DTR', 'Generating Transmittal PDF...')
      : null

  let logoBase64 = null
  try {
    logoBase64 = await toBase64('/images/CityOfTagumLogo.png')
  } catch {
    logoBase64 = null
  }

  const context = {
    departmentName: options.departmentName || '',
    periodLabel: options.periodLabel || '',
    transmittalDate:
      options.transmittalDate ||
      new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    preparedBy: options.preparedBy || {},
    notedBy: options.notedBy || {},
  }

  const content = normalizedGroups.flatMap((group, idx) =>
    buildGroupContent(group, context, logoBase64, idx === normalizedGroups.length - 1),
  )

  const docDefinition = {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [38, 32, 38, 36],
    info: {
      title: 'Transmittal of DTR',
      author: 'City of Tagum - Leave Management System',
    },
    content,
    defaultStyle: {
      font: 'Roboto',
      color: '#0f172a',
    },
  }

  const pdf = pdfMake.createPdf(docDefinition)

  if (action === 'download') {
    const filename = `Transmittal_of_DTR_${new Date().toISOString().slice(0, 10)}.pdf`
    pdf.download(filename)
    return
  }

  if (action === 'print') {
    pdf.print()
    return
  }

  try {
    const blob = await pdf.getBlob()
    const objectUrl = URL.createObjectURL(blob)
    if (targetWin && !targetWin.closed) {
      targetWin.location.href = objectUrl
    } else {
      window.open(objectUrl, '_blank')
    }
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
  } catch (err) {
    if (targetWin && !targetWin.closed) {
      targetWin.close()
    }
    throw err
  }
}
