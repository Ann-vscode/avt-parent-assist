import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

const FAMILY_ID = process.env.NEXT_PUBLIC_FAMILY_ID ?? '4bcbdbe5-3327-43e9-ac12-39e0c3e2a1b0';

export async function GET() {
  try {
    const today = new Date().toISOString().split('T')[0];

    // 查询 daily_tasks
    const { data: tasks, error: tasksError } = await supabaseAdmin
      .from('daily_tasks')
      .select('id, scene, scheduled_time, strategy, target_word, prompt_card, status')
      .eq('family_id', FAMILY_ID)
      .eq('task_date', today)
      .order('scheduled_time', { ascending: true });

    if (tasksError) {
      return NextResponse.json({ error: tasksError.message }, { status: 500 });
    }

    // 查询 families 获取 child_name
    const { data: family, error: familyError } = await supabaseAdmin
      .from('families')
      .select('child_name')
      .eq('id', FAMILY_ID)
      .single();

    if (familyError) {
      return NextResponse.json({ error: familyError.message }, { status: 500 });
    }

    return NextResponse.json({
      child_name: family.child_name,
      family_id: FAMILY_ID,
      tasks: tasks ?? [],
    });
  } catch (error) {
    return NextResponse.json(
      { error: String(error) },
      { status: 500 },
    );
  }
}
