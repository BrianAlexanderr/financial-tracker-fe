const idr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const idrCompact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 })

export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const

export const WEEKDAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const

export function formatRupiah(value: number): string {
  const sign = value < 0 ? '-' : ''
  return `${sign}Rp ${idr.format(Math.abs(Math.round(value)))}`
}

export function formatSignedRupiah(value: number): string {
  if (value === 0) return formatRupiah(0)
  return `${value > 0 ? '+' : '-'}Rp ${idr.format(Math.abs(Math.round(value)))}`
}

export function formatCompactRupiah(value: number): string {
  const sign = value < 0 ? '-' : ''
  const abs = Math.abs(value)
  if (abs < 1000) return `${sign}Rp ${idr.format(abs)}`
  return `${sign}Rp ${idrCompact.format(abs)}`
}

export function formatNumber(value: number): string {
  return idr.format(value)
}

export function formatPercent(value: number, opts: { sign?: boolean; digits?: number } = {}): string {
  const digits = opts.digits ?? 0
  const prefix = opts.sign && value > 0 ? '+' : ''
  return `${prefix}${new Intl.NumberFormat('id-ID', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value)}%`
}

export function toISODate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function monthKeyOf(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function parseMonthKey(month: string): { year: number; monthIndex: number } {
  const [year, m] = month.split('-').map(Number)
  return { year, monthIndex: (m ?? 1) - 1 }
}

export function addMonths(month: string, delta: number): string {
  const { year, monthIndex } = parseMonthKey(month)
  return monthKeyOf(new Date(year, monthIndex + delta, 1))
}

export function daysInMonth(month: string): number {
  const { year, monthIndex } = parseMonthKey(month)
  return new Date(year, monthIndex + 1, 0).getDate()
}

export function monthLabel(month: string, opts: { short?: boolean; withYear?: boolean } = {}): string {
  const { year, monthIndex } = parseMonthKey(month)
  const name = opts.short ? MONTH_SHORT[monthIndex] : MONTH_NAMES[monthIndex]
  if (opts.withYear === false) return name
  return `${name} ${year}`
}

export function formatDateShort(iso: string): string {
  const date = parseISODate(iso)
  return `${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`
}

export function formatDateLong(iso: string): string {
  const date = parseISODate(iso)
  return `${WEEKDAY_NAMES[date.getDay()]}, ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`
}

export function weekdayOf(iso: string): string {
  return WEEKDAY_NAMES[parseISODate(iso).getDay()]
}

export function relativeDayLabel(iso: string): string | null {
  const today = todayISO()
  if (iso === today) return 'Hari ini'
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (iso === toISODate(yesterday)) return 'Kemarin'
  return null
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = parseISODate(value)
  return !Number.isNaN(date.getTime()) && toISODate(date) === value
}
