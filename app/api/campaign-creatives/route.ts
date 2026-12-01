import { NextResponse } from 'next/server'
import { del } from '@vercel/blob'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'

const MAX_SIZE = 50 * 1024 * 1024
const BLOB_HOST = '.public.blob.vercel-storage.com'

export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody
  try {
    const response = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ['image/*', 'video/*'],
        maximumSizeInBytes: MAX_SIZE,
        addRandomSuffix: true,
      }),
      onUploadCompleted: async () => undefined,
    })
    return NextResponse.json(response)
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Falha no upload' }, { status: 400 })
  }
}

export async function DELETE(request: Request) {
  const { urls } = (await request.json()) as { urls?: unknown }
  const list = Array.isArray(urls) ? urls.filter((url): url is string => typeof url === 'string' && new URL(url).hostname.endsWith(BLOB_HOST)) : []
  if (list.length === 0) return NextResponse.json({ ok: true })
  await del(list)
  return NextResponse.json({ ok: true })
}
