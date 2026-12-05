import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Serves the IndexNow verification key file so Bing, Yandex, DuckDuckGo, Naver & Seznam
 * automatically verify ownership and index newly published pages within seconds.
 */
export async function GET() {
  const key = (process.env.INDEXNOW_KEY || '').trim();
  if (!key) {
    return new NextResponse('IndexNow key not configured', { status: 404 });
  }
  return new NextResponse(key, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
