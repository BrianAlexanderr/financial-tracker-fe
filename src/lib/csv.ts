const FORMULA_TRIGGER = /^[=+\-@\t\r]/
const NEEDS_QUOTING = /[",\r\n]/

/**
 * Netralkan sel yang bisa dieksekusi spreadsheet (CSV formula injection),
 * lalu kutip bila mengandung koma, kutip, atau baris baru.
 */
export function sanitizeCsvCell(value: string | number): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (FORMULA_TRIGGER.test(text)) text = `'${text}`
  if (NEEDS_QUOTING.test(text)) text = `"${text.replace(/"/g, '""')}"`
  return text
}

export function toCsv(rows: Array<Array<string | number>>): string {
  return rows.map((row) => row.map(sanitizeCsvCell).join(',')).join('\r\n')
}

export function downloadCsv(filename: string, csv: string): void {
  // BOM agar Excel membaca karakter non-ASCII dengan benar.
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
