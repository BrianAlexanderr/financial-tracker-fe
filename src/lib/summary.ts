import type { CategoryBreakdown, DailyPoint, MonthSummary, Transaction, TxType } from '@/types'
import { daysInMonth } from '@/lib/format'

function buildBreakdown(list: Transaction[], total: number): CategoryBreakdown[] {
  const map = new Map<string, { amount: number; count: number }>()
  for (const tx of list) {
    const current = map.get(tx.categoryId) ?? { amount: 0, count: 0 }
    current.amount += tx.amount
    current.count += 1
    map.set(tx.categoryId, current)
  }
  return [...map.entries()]
    .map(([categoryId, value]) => ({
      categoryId,
      amount: value.amount,
      count: value.count,
      share: total > 0 ? (value.amount / total) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
}

function buildDaily(list: Transaction[], month: string): DailyPoint[] {
  const total = daysInMonth(month)
  const points: DailyPoint[] = Array.from({ length: total }, (_, index) => ({
    day: index + 1,
    income: 0,
    expense: 0,
  }))
  for (const tx of list) {
    const day = Number(tx.transactionDate.slice(8, 10))
    const point = points[day - 1]
    if (!point) continue
    if (tx.type === 'INCOME') point.income += tx.amount
    else point.expense += tx.amount
  }
  return points
}

export function buildMonthSummary(transactions: Transaction[], month: string): MonthSummary {
  const inMonth = transactions.filter((tx) => tx.transactionDate.startsWith(month))
  const income = inMonth.filter((tx) => tx.type === 'INCOME').reduce((sum, tx) => sum + tx.amount, 0)
  const expense = inMonth.filter((tx) => tx.type === 'EXPENSE').reduce((sum, tx) => sum + tx.amount, 0)
  const breakdown: Record<TxType, CategoryBreakdown[]> = {
    INCOME: buildBreakdown(
      inMonth.filter((tx) => tx.type === 'INCOME'),
      income,
    ),
    EXPENSE: buildBreakdown(
      inMonth.filter((tx) => tx.type === 'EXPENSE'),
      expense,
    ),
  }
  return {
    month,
    income,
    expense,
    net: income - expense,
    count: inMonth.length,
    breakdown,
    daily: buildDaily(inMonth, month),
  }
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return ((current - previous) / Math.abs(previous)) * 100
}
