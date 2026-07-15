import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      family_id,
      week_start,
      stage_name,
      target_words,
      strategies,
      daily_task_count,
      therapist_id,
    } = body;

    if (!family_id || !week_start) {
      return NextResponse.json(
        { error: '缺少必填字段 (family_id, week_start)' },
        { status: 400 },
      );
    }

    // 如果未传 therapist_id，从 families 表查询
    let therapistId = therapist_id;
    if (!therapistId) {
      const { data: family } = await supabaseAdmin
        .from('families')
        .select('therapist_id')
        .eq('id', family_id)
        .single();

      if (!family) {
        return NextResponse.json({ error: '家庭不存在' }, { status: 404 });
      }
      therapistId = family.therapist_id;
    }

    const { data: plan, error: insertError } = await supabaseAdmin
      .from('weekly_plans')
      .insert({
        family_id,
        therapist_id: therapistId,
        week_start,
        stage_name: stage_name ?? null,
        target_words: Array.isArray(target_words) ? target_words.join(', ') : target_words,
        strategies: Array.isArray(strategies) ? strategies.join(',') : (strategies ?? 'auditory_first'),
        daily_task_count: daily_task_count ?? 3,
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({ plan }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: String(error) },
      { status: 500 },
    );
  }
}
