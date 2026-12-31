import { api } from '@/lib/api.ts'
import type { Category, CategoryDraft, TxType } from '@/types'

interface CategoryDto {
    id: string
    name: string
    type: TxType
    color: string
    archived_at: string | null
    created_at: string
}

interface DataResponse<T> {
    data: T
}

export interface CategoryPatchPayload {
    name?: string
    type?: TxType
    color?: string
    archived?: boolean
}

function toCategory(dto: CategoryDto): Category {
    return {
        id: dto.id,
        name: dto.name,
        type: dto.type,
        color: dto.color,
        archivedAt: dto.archived_at,
        createdAt: dto.created_at,
    }
}

export const categoriesService = {
    async list(): Promise<Category[]> {
        const res = await api.get<DataResponse<CategoryDto[]>>('/categories')
        return res.data.map(toCategory)
    },

    async create(draft: CategoryDraft): Promise<Category> {
        const payload = {
            name: draft.name.trim(),
            type: draft.type,
            color: draft.color,
        }
        const res = await api.post<DataResponse<CategoryDto>>('/categories', payload)
        return toCategory(res.data)
    },

    async patch(id: string, payload: CategoryPatchPayload): Promise<Category> {
        const body: CategoryPatchPayload = {
            ...payload,
            ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
        }
        const res = await api.patch<DataResponse<CategoryDto>>(`/categories/${id}`, body)
        return toCategory(res.data)
    },

    async remove(id: string): Promise<void> {
        await api.delete(`/categories/${id}`)
    },
}
