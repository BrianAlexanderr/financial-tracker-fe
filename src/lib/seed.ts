import type { Category, Transaction, TxType } from '@/types'
import { addMonths, daysInMonth, monthKeyOf, parseMonthKey, toISODate } from '@/lib/format'

export const CATEGORY_COLORS = [
  '#1d7a5b',
  '#2f6f8f',
  '#3b7ea1',
  '#4b9a8b',
  '#7c8b3a',
  '#a6782e',
  '#c07a4a',
  '#bf5a3f',
  '#b44d6b',
  '#8c6bb1',
  '#6b7a99',
  '#5f7f6f',
] as const

interface CategorySeed {
  id: string
  name: string
  type: TxType
  color: string
}

const CATEGORY_SEEDS: CategorySeed[] = [
  { id: 'cat-gaji', name: 'Gaji', type: 'INCOME', color: '#1d7a5b' },
  { id: 'cat-freelance', name: 'Freelance', type: 'INCOME', color: '#2f6f8f' },
  { id: 'cat-investasi', name: 'Hasil Investasi', type: 'INCOME', color: '#a6782e' },
  { id: 'cat-makan', name: 'Makan & Minum', type: 'EXPENSE', color: '#bf5a3f' },
  { id: 'cat-transport', name: 'Transportasi', type: 'EXPENSE', color: '#3b7ea1' },
  { id: 'cat-tagihan', name: 'Tagihan', type: 'EXPENSE', color: '#6b7a99' },
  { id: 'cat-belanja', name: 'Belanja', type: 'EXPENSE', color: '#b44d6b' },
  { id: 'cat-hiburan', name: 'Hiburan', type: 'EXPENSE', color: '#8c6bb1' },
  { id: 'cat-kesehatan', name: 'Kesehatan', type: 'EXPENSE', color: '#4b9a8b' },
  { id: 'cat-pendidikan', name: 'Pendidikan', type: 'EXPENSE', color: '#7c8b3a' },
  { id: 'cat-keluarga', name: 'Keluarga', type: 'EXPENSE', color: '#c07a4a' },
]

export const DEFAULT_CATEGORY_IDS = {
  gaji: 'cat-gaji',
  freelance: 'cat-freelance',
  investasi: 'cat-investasi',
  makan: 'cat-makan',
  transport: 'cat-transport',
  tagihan: 'cat-tagihan',
  belanja: 'cat-belanja',
  hiburan: 'cat-hiburan',
  kesehatan: 'cat-kesehatan',
  pendidikan: 'cat-pendidikan',
  keluarga: 'cat-keluarga',
} as const

export function seedCategories(now: Date = new Date()): Category[] {
  const stamp = now.toISOString()
  return CATEGORY_SEEDS.map((seed) => ({ ...seed, archivedAt: null, createdAt: stamp }))
}

type Rng = () => number

function mulberry32(seed: number): Rng {
  let state = seed
  return () => {
    state += 0x6d2b79f5
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashString(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

const pick = <T,>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]!
const between = (rng: Rng, min: number, max: number) => min + rng() * (max - min)
const roundTo = (value: number, step = 1000) => Math.max(step, Math.round(value / step) * step)

const FOOD = [
  'Makan siang di warteg',
  'Kopi susu',
  'Sarapan bubur ayam',
  'Makan malam bersama teman',
  'Pesan antar makanan',
  'Bakso & es teh',
  'Roti bakar',
  'Nasi padang',
  'Jajan di kantin',
  'Makan siang bersama tim',
]
const COFFEE = ['Kopi susu', 'Es kopi', 'Teh tarik', 'Jajan sore', 'Gorengan']
const TRANSPORT = ['Ojek online ke kantor', 'Isi bensin', 'Parkir', 'KRL Commuter Line', 'Transjakarta', 'Ojek online pulang']
const SHOPPING = ['Belanja bulanan di supermarket', 'Perlengkapan dapur', 'Baju baru', 'Skincare', 'Alat tulis kantor']
const FUN = ['Tiket bioskop', 'Langganan streaming', 'Buku & komik', 'Karaoke', 'Konser mini', 'Main board game']
const STREAMING = ['Netflix', 'Spotify']
const HEALTH = ['Vitamin & suplemen', 'Konsultasi dokter', 'Obat di apotek']
const EDUCATION = ['Kursus online', 'Buku referensi', 'Seminar profesional']
const FREELANCE = ['Proyek desain landing page', 'Pembuatan company profile', 'Audit UX aplikasi kasir', 'Konsultasi frontend']

/**
 * Data dummy deterministik: tiga bulan terakhir (bulan berjalan + dua bulan sebelumnya).
 * Bulan berjalan hanya terisi sampai tanggal hari ini agar terlihat seperti catatan nyata.
 */
export function seedTransactions(currentMonth: string = monthKeyOf(), now: Date = new Date()): Transaction[] {
  const transactions: Transaction[] = []
  const months = [currentMonth, addMonths(currentMonth, -1), addMonths(currentMonth, -2)]

  for (const month of months) {
    const rng = mulberry32(hashString(`rinci-${month}`))
    const { year, monthIndex } = parseMonthKey(month)
    const totalDays = daysInMonth(month)
    const isCurrent = month === currentMonth
    const maxDay = isCurrent ? Math.min(now.getDate(), totalDays) : totalDays
    let sequence = 0

    const push = (day: number, categoryId: string, type: TxType, amount: number, description: string) => {
      if (day < 1 || day > maxDay) return
      const iso = toISODate(new Date(year, monthIndex, day))
      sequence += 1
      const hour = String(7 + (sequence % 12)).padStart(2, '0')
      const minute = String((sequence * 13) % 60).padStart(2, '0')
      const stamp = `${iso}T${hour}:${minute}:00.000Z`
      transactions.push({
        id: `tx-${month}-${String(sequence).padStart(3, '0')}`,
        categoryId,
        type,
        amount: roundTo(amount),
        description,
        transactionDate: iso,
        createdAt: stamp,
        updatedAt: stamp,
      })
    }

    // Pemasukan tetap & berkala
    push(25, DEFAULT_CATEGORY_IDS.gaji, 'INCOME', 8_500_000, 'Gaji bulanan')
    push(5, DEFAULT_CATEGORY_IDS.investasi, 'INCOME', between(rng, 110, 360) * 1000, 'Dividen reksa dana')

    const freelanceCount = rng() < 0.45 ? 2 : 1
    for (let i = 0; i < freelanceCount; i += 1) {
      const day = Math.floor(between(rng, 6, Math.max(8, maxDay - 2)))
      push(day + i * 2, DEFAULT_CATEGORY_IDS.freelance, 'INCOME', between(rng, 1_500, 3_200) * 1000, pick(rng, FREELANCE))
    }

    // Pengeluaran tetap
    push(2, DEFAULT_CATEGORY_IDS.keluarga, 'EXPENSE', 1_000_000, 'Uang bulanan orang tua')
    push(3, DEFAULT_CATEGORY_IDS.tagihan, 'EXPENSE', between(rng, 270, 340) * 1000, 'Token listrik PLN')
    push(5, DEFAULT_CATEGORY_IDS.tagihan, 'EXPENSE', 395_000, 'IndiHome — internet rumah')
    push(12, DEFAULT_CATEGORY_IDS.tagihan, 'EXPENSE', 100_000, 'Pulsa & paket data')
    push(20, DEFAULT_CATEGORY_IDS.tagihan, 'EXPENSE', 145_000, 'Tagihan air PDAM')

    // Pengeluaran harian
    for (let day = 1; day <= maxDay; day += 1) {
      const weekday = new Date(year, monthIndex, day).getDay()
      const isWeekend = weekday === 0 || weekday === 6

      if (rng() < 0.82) push(day, DEFAULT_CATEGORY_IDS.makan, 'EXPENSE', between(rng, 18, 62) * 1000, pick(rng, FOOD))
      if (rng() < 0.32) push(day, DEFAULT_CATEGORY_IDS.makan, 'EXPENSE', between(rng, 10, 32) * 1000, pick(rng, COFFEE))
      if (rng() < 0.62) push(day, DEFAULT_CATEGORY_IDS.transport, 'EXPENSE', between(rng, 9, 46) * 1000, pick(rng, TRANSPORT))

      if ([4, 11, 18, 26].includes(day) && rng() < 0.75) {
        push(day, DEFAULT_CATEGORY_IDS.belanja, 'EXPENSE', between(rng, 120, 460) * 1000, pick(rng, SHOPPING))
      }
      if (isWeekend && rng() < 0.55) {
        push(day, DEFAULT_CATEGORY_IDS.hiburan, 'EXPENSE', between(rng, 45, 160) * 1000, pick(rng, FUN))
      }
    }

    push(14, DEFAULT_CATEGORY_IDS.hiburan, 'EXPENSE', pick(rng, [54_000, 62_000]), pick(rng, STREAMING))

    if (rng() < 0.6) {
      push(Math.floor(between(rng, 4, Math.max(6, maxDay - 1))), DEFAULT_CATEGORY_IDS.kesehatan, 'EXPENSE', between(rng, 75, 320) * 1000, pick(rng, HEALTH))
    }
    if (rng() < 0.45) {
      push(Math.floor(between(rng, 7, Math.max(9, maxDay - 1))), DEFAULT_CATEGORY_IDS.pendidikan, 'EXPENSE', between(rng, 99, 350) * 1000, pick(rng, EDUCATION))
    }
  }

  return transactions
}
