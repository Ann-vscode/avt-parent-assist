import { NextRequest, NextResponse } from 'next/server'
import { webpush } from '@/lib/push'
import { supabaseAdmin } from '@/lib/supabase-admin'

export async function POST(req: NextRequest) {
  // 使用北京时间（UTC+8）匹配数据库中的 scheduled_time
  const now = new Date()
  const chinaOffset = 8 * 60 * 60 * 1000
  const chinaNow = new Date(now.getTime() + chinaOffset)
  const currentTime = `${String(chinaNow.getUTCHours()).padStart(2, '0')}:${String(chinaNow.getUTCMinutes()).padStart(2, '0')}`
  const today = chinaNow.toISOString().split('T')[0]

  // JITAI 规则：夜间静默 21:00-07:00（北京时间）
  const hour = chinaNow.getUTCHours()
  if (hour >= 21 || hour < 7) {
    return NextResponse.json({ sent: 0, reason: '夜间静默时段' })
  }

  // 查询待推送的任务（今天、到时间了、状态是 pending）
  const { data: tasks, error } = await supabaseAdmin
    .from('daily_tasks')
    .select('*, family:family_id(child_name)')
    .eq('task_date', today)
    .eq('status', 'pending')
    .lte('scheduled_time', currentTime)
    .order('scheduled_time')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!tasks || tasks.length === 0) return NextResponse.json({ sent: 0 })

  let sent = 0

  for (const task of tasks) {
    // 查询该家庭的推送订阅
    const { data: subs } = await supabaseAdmin
      .from('push_subscriptions')
      .select('*')
      .eq('family_id', task.family_id)

    if (!subs || subs.length === 0) continue

    // 构造推送内容
    const title = `${task.scene}时间到了`
    const body = `今日训练：${task.strategy} — ${task.target_word}`
    const promptCard = task.prompt_card as { title?: string; instruction?: string } | null

    const notificationBody = promptCard?.instruction 
      ? `${promptCard.instruction}（${task.target_word}）`
      : body

    // 发送推送
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth }
          },
          JSON.stringify({ 
            title, 
            body: notificationBody, 
            url: '/today',
            taskId: task.id
          })
        )
        sent++
      } catch (err) {
        console.error('推送失败:', err)
        // 如果订阅失效，删除记录
        if ((err as any).statusCode === 410) {
          await supabaseAdmin.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
        }
      }
    }

    // 更新任务状态为 notified
    await supabaseAdmin
      .from('daily_tasks')
      .update({ status: 'notified' })
      .eq('id', task.id)
  }

  return NextResponse.json({ sent, time: currentTime })
}
