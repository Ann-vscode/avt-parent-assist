import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  // 简单的 cron 防护：检查 query 参数
  const { searchParams } = new URL(req.url)
  const secret = searchParams.get('secret')
  
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/push/send`, {
    method: 'POST'
  })
  const data = await res.json()
  return NextResponse.json(data)
}
