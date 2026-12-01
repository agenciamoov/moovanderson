import { db } from '@/lib/db'

export async function getRequestDb() {
  return db
}
