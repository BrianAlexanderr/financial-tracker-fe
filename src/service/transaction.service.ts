import { api } from '@/lib/api'
import type { Transaction, TransactionDraft } from '@/types'

/** Bentuk data dari backend. */
interface TransactionDto {
  id: string
  category_id: string
  type: Transaction['type']
  amount: number
  description: string
  transaction_date: string
  created_at: string
  updated_at: string
}

interface ListResponse {
  data: TransactionDto[]
  meta: { total: number; limit: number; offset: number }
}

const PAGE_SIZE = 100 // batas maksimum backend

const toModel = (dto: TransactionDto): Transaction => ({
  id: dto.id,
  categoryId: dto.category_id,
  type: dto.type,
  amount: dto.amount,
  description: dto.description,
  transactionDate: dto.transaction_date,
  createdAt: dto.created_at,
  updatedAt: dto.updated_at,
})

const toPayload = (draft: TransactionDraft) => ({
  category_id: draft.categoryId,
  type: draft.type,
  amount: draft.amount,
  description: draft.description.trim(),
  transaction_date: draft.transactionDate,
})

export const transactionService = {
  /** Mengambil semua halaman, karena store menghitung ringkasan di sisi klien. */
  async listAll(): Promise<Transaction[]> {
    const rows: TransactionDto[] = []
    let total = 0
    do {
      const page = await api.get<ListResponse>('/transactions', {
        params: { limit: PAGE_SIZE, offset: rows.length },
      })
      if (page.data.length === 0) break
      rows.push(...page.data)
      total = page.meta.total
    } while (rows.length < total)
    return rows.map(toModel)
  },

  async create(draft: TransactionDraft) {
    const res = await api.post<{ data: TransactionDto }>('/transactions', toPayload(draft))
    return toModel(res.data)
  },

  async update(id: string, draft: TransactionDraft) {
    const res = await api.patch<{ data: TransactionDto }>(`/transactions/${id}`, toPayload(draft))
    return toModel(res.data)
  },

  remove: (id: string) => api.delete(`/transactions/${id}`),
}
