export type TxType = 'INCOME' | 'EXPENSE'

export interface User {
  id: string
  name: string
  email: string
}

export interface Category {
  id: string
  name: string
  type: TxType
  color: string
  archivedAt: string | null
  createdAt: string
}

export interface Transaction {
  id: string
  categoryId: string
  type: TxType
  /** Rupiah penuh, selalu bilangan bulat positif (mengikuti NFR-04: tanpa float). */
  amount: number
  description: string
  /** Format YYYY-MM-DD */
  transactionDate: string
  createdAt: string
  updatedAt: string
}

export interface CategoryDraft {
  name: string
  type: TxType
  color: string
}

export interface TransactionDraft {
  type: TxType
  amount: number
  categoryId: string
  description: string
  transactionDate: string
}

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { data?: undefined } : { data: T }))
  | { ok: false; code: 'VALIDATION' | 'NOT_FOUND' | 'IN_USE' | 'DUPLICATE'; message: string; count?: number }

export interface DonutSlice {
  label: string
  value: number
  color: string
}

export interface DailyPoint {
  /** Tanggal 1–31 */
  day: number
  income: number
  expense: number
}

export interface CategoryBreakdown {
  categoryId: string
  amount: number
  share: number
  count: number
}

export interface MonthSummary {
  month: string
  income: number
  expense: number
  net: number
  count: number
  breakdown: Record<TxType, CategoryBreakdown[]>
  daily: DailyPoint[]
}
