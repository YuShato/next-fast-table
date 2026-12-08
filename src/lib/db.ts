import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'

declare global {
  var prisma: PrismaClient | undefined
}

function cleanUrl(url: string): string {
  try {
    const u = new URL(url)
    u.searchParams.delete('channel_binding')
    return u.toString()
  } catch {
    return url
  }
}

function createClient() {
  const connectionString = process.env.DIRECT_URL
  if (!connectionString) throw new Error('DIRECT_URL is not set')

  const pool = new Pool({
    connectionString: cleanUrl(connectionString),
    connectionTimeoutMillis: 10000,
    max: 5,
  })

  // При обрыве соединения — уничтожаем его и создаём новое
  pool.on('error', (err) => {
    console.error('Pool error, destroying connection:', err.message)
    // Pool автоматически создаст новое соединение при следующем запросе
  })

  const adapter = new PrismaPg(pool)
  return new PrismaClient({ adapter })
}

const db = globalThis.prisma || createClient()
export const getPrisma = () => db
export default db

if (process.env.NODE_ENV !== 'production') globalThis.prisma = db
