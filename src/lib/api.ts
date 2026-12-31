import axios, { AxiosError, type AxiosRequestConfig } from 'axios'

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public code?: string,
    public details?: { field: string; message: string }[],
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api',
  withCredentials: true,
  timeout: 10_000,
})

let unauthorizedHandler: (() => void) | undefined
export function onUnauthorized(handler: () => void) {
  unauthorizedHandler = handler
}

function toApiError(error: unknown): ApiError {
  if (!(error instanceof AxiosError) || !error.response) {
    return new ApiError('Tidak dapat terhubung ke server. Coba lagi.')
  }
  const { status, data } = error.response
  return new ApiError(
    data?.details?.[0]?.message ?? data?.message ?? 'Terjadi kesalahan.',
    status,
    data?.code,
    data?.details,
  )
}

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await client.request<T>(config)
    return response.data
  } catch (error) {
    const apiError = toApiError(error)
    if (apiError.code === 'UNAUTHORIZED') unauthorizedHandler?.()
    throw apiError
  }
}

export const api = {
  get: <T>(url: string, config?: AxiosRequestConfig) => request<T>({ ...config, method: 'GET', url }),
  post: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: 'POST', url, data }),
  patch: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: 'PATCH', url, data }),
  delete: <T = void>(url: string, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: 'DELETE', url }),
}
