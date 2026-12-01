'use client'

import { upload } from '@vercel/blob/client'
import type { CampaignCreative } from '@/lib/content-sync'

export const MAX_CREATIVE_SIZE = 50 * 1024 * 1024
export const MAX_CREATIVES = 10

export async function uploadCreative(file: File): Promise<CampaignCreative> {
  const safeName = file.name.replace(/[^\w.\-]+/g, '_')
  const blob = await upload(`campanhas/${safeName}`, file, {
    access: 'public',
    handleUploadUrl: '/api/campaign-creatives',
    multipart: file.size > 10 * 1024 * 1024,
  })
  return { id: crypto.randomUUID(), name: file.name, url: blob.url, type: file.type.startsWith('video/') ? 'video' : 'image', size: file.size }
}

export async function deleteCreativeFiles(creatives: CampaignCreative[]) {
  const urls = creatives.map((creative) => creative.url)
  if (urls.length === 0) return
  await fetch('/api/campaign-creatives', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urls }) }).catch(() => undefined)
}
