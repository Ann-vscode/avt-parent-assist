import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

const FAMILY_ID = process.env.NEXT_PUBLIC_FAMILY_ID ?? '4bcbdbe5-3327-43e9-ac12-39e0c3e2a1b0';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: taskId } = await params;

    // 先查询当前任务状态
    const { data: task, error: queryError } = await supabaseAdmin
      .from('daily_tasks')
      .select('id, status')
      .eq('id', taskId)
      .single();

    if (queryError) {
      return NextResponse.json({ error: queryError.message }, { status: 500 });
    }

    if (!task) {
      return NextResponse.json({ error: '任务不存在' }, { status: 404 });
    }

    const validStatuses = ['pending', 'pushed'];
    if (!validStatuses.includes(task.status)) {
      return NextResponse.json(
        { error: `任务状态不可变更（当前状态：${task.status}）` },
        { status: 400 },
      );
    }

    // 条件更新：只有当 status 仍为旧值时才能成功
    const { data: updated, error: updateError } = await supabaseAdmin
      .from('daily_tasks')
      .update({ status: 'completed' })
      .eq('id', taskId)
      .eq('status', task.status)
      .select();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    if (!updated || updated.length === 0) {
      return NextResponse.json(
        { error: '任务状态已变更，请刷新' },
        { status: 409 },
      );
    }

    // 同步插入 execution_logs
    const { error: logError } = await supabaseAdmin
      .from('execution_logs')
      .insert({
        task_id: taskId,
        family_id: FAMILY_ID,
        created_at: new Date().toISOString(),
      });

    if (logError) {
      // 日志插入失败，回滚 daily_tasks 更新
      await supabaseAdmin
        .from('daily_tasks')
        .update({ status: task.status })
        .eq('id', taskId);

      return NextResponse.json({ error: logError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: String(error) },
      { status: 500 },
    );
  }
}
