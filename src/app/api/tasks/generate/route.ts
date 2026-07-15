import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// ─── 类型定义 ───────────────────────────────────────────────

interface GenerateRequest {
  childName: string;
  childAgeMonths: number;
  avtStage: number;
  weeklyGoal: string;
  targetWords: string[];
  dailyTaskCount: number;
  strategies: string[];
  routine: {
    breakfast: string;
    play: string;
    lunch: string;
    bath: string;
    bedtime: string;
  };
}

interface DailyTask {
  date: string;       // "2026-07-13"
  dayOfWeek: string;  // "周一"
  scene: string;
  time: string;
  strategy: string;
  targetWord: string;
  instruction: string;
}

// ─── 助手函数 ───────────────────────────────────────────────

const AVT_STAGE_LABELS: Record<number, string> = {
  1: '第1阶段：听觉察觉',
  2: '第2阶段：听觉分辨',
  3: '第3阶段：听觉确认',
  4: '第4阶段：听觉理解',
};

const STRATEGY_LABELS: Record<string, string> = {
  auditory_first: '听觉先行',
  auditory_bombardment: '听觉轰炸',
  naming_wait: '命名等待',
};

/**
 * 生成未来7天的日期列表（从明天开始）
 */
function generateNext7Days(): { dateStr: string; dayLabel: string }[] {
  const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const result: { dateStr: string; dayLabel: string }[] = [];
  const today = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    result.push({
      dateStr: d.toISOString().split('T')[0],
      dayLabel: days[d.getDay()],
    });
  }
  return result;
}

/**
 * 构建 DeepSeek 的 system prompt
 */
function buildSystemPrompt(): string {
  return `你是一位AVT（听觉口语法）康复训练专家。请根据以下信息，为听损儿童家长生成7天的每日微任务。

每个微任务要求：
- 场景化：绑定到具体生活场景（早餐、游戏、午餐、洗澡、睡前）
- 策略匹配：每次只使用1种策略
- 话术简洁：家长执行指令不超过20字
- 词汇覆盖：目标词汇在7天内循环出现

输出格式：严格输出一个JSON数组，不要包含任何其他文字说明。数组每个元素格式：
{
  "date": "日期字符串",
  "dayOfWeek": "周几",
  "scene": "场景",
  "time": "时间",
  "strategy": "策略英文标识",
  "targetWord": "目标词汇",
  "instruction": "家长执行指令（不超过20字）"
}`;
}

/**
 * 构建 user prompt
 */
function buildUserPrompt(params: GenerateRequest): string {
  const weekDays = generateNext7Days();
  const daysDesc = weekDays.map(d => `${d.dateStr} (${d.dayLabel})`).join('、');
  const strategiesDesc = params.strategies
    .map(s => `${s}（${STRATEGY_LABELS[s] || s}）`)
    .join('、');

  return `## 儿童信息
- 姓名：${params.childName}
- 月龄：${params.childAgeMonths}个月
- 当前阶段：${AVT_STAGE_LABELS[params.avtStage] || `第${params.avtStage}阶段`}

## 本周目标
${params.weeklyGoal}

## 目标词汇
${params.targetWords.join('、')}

## 策略列表（每次只用1种，轮转使用）
${strategiesDesc}

## 每日任务数
每天 ${params.dailyTaskCount} 个

## 作息时间
- 早餐：${params.routine.breakfast}
- 游戏：${params.routine.play}
- 午餐：${params.routine.lunch}
- 洗澡：${params.routine.bath}
- 睡前：${params.routine.bedtime}

## 生成日期
${daysDesc}

请为上述7天每天生成${params.dailyTaskCount}个微任务，共${7 * params.dailyTaskCount}个任务。
严格按照JSON数组格式输出，不要添加任何其他文字。`;
}

/**
 * 调用 DeepSeek API
 */
async function callDeepSeek(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error('未配置 DEEPSEEK_API_KEY 环境变量');
  }

  const res = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 8192,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`DeepSeek API 调用失败 (${res.status}): ${errBody}`);
  }

  const json = await res.json();
  return json.choices?.[0]?.message?.content ?? '';
}

/**
 * 从 AI 响应中提取 JSON（3层回退）
 */
function extractJSON(text: string): DailyTask[] {
  // 第1层：直接 parse
  try {
    return JSON.parse(text);
  } catch {
    // 忽略
  }

  // 第2层：提取 markdown 代码块
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    try {
      return JSON.parse(codeBlockMatch[1].trim());
    } catch {
      // 忽略
    }
  }

  // 第3层：尝试提取首尾花括号/方括号
  const arrayMatch = text.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    try {
      return JSON.parse(arrayMatch[0]);
    } catch {
      // 忽略
    }
  }

  throw new Error('无法从 AI 响应中解析 JSON');
}

// ─── POST Handler ──────────────────────────────────────────

export async function POST(request: Request) {
  try {
    const body: GenerateRequest = await request.json();

    // ── 参数校验 ──
    if (!body.childName || !body.weeklyGoal || !body.targetWords?.length) {
      return NextResponse.json(
        { error: '缺少必填字段 (childName, weeklyGoal, targetWords)' },
        { status: 400 },
      );
    }

    const dailyCount = body.dailyTaskCount || 3;
    const strategies = body.strategies ?? ['auditory_first'];
    const routine = body.routine ?? {
      breakfast: '07:30',
      play: '10:00',
      lunch: '12:00',
      bath: '18:00',
      bedtime: '20:00',
    };

    // ── 1. 插入/查询 families 表 ──
    const { data: existingFamily } = await supabaseAdmin
      .from('families')
      .select('id')
      .eq('child_name', body.childName)
      .maybeSingle();

    let familyId: string;
    if (existingFamily) {
      familyId = existingFamily.id;
    } else {
      const { data: newFamily, error: familyInsertError } = await supabaseAdmin
        .from('families')
        .insert({
          child_name: body.childName,
          parent_name: body.childName + '家长',
          therapist_id: '00000000-0000-0000-0000-000000000001',
          child_age_months: body.childAgeMonths,
          avt_stage: body.avtStage,
          routine: body.routine,
        })
        .select('id')
        .single();

      if (familyInsertError) {
        return NextResponse.json(
          { error: `创建家庭记录失败: ${familyInsertError.message}` },
          { status: 500 },
        );
      }
      familyId = newFamily.id;
    }

    // ── 2. 插入 weekly_plans 表 ──
    const { data: plan, error: planInsertError } = await supabaseAdmin
      .from('weekly_plans')
      .insert({
        family_id: familyId,
        therapist_id: '00000000-0000-0000-0000-000000000001',
        week_start: generateNext7Days()[0].dateStr,
        stage_name: AVT_STAGE_LABELS[body.avtStage] || null,
        target_words: body.targetWords.join(', '),
        strategies: strategies.join(','),
        daily_task_count: dailyCount,
      })
      .select('id')
      .single();

    if (planInsertError) {
      return NextResponse.json(
        { error: `创建周计划失败: ${planInsertError.message}` },
        { status: 500 },
      );
    }

    // ── 3. 调用 DeepSeek 生成任务 ──
    const systemPrompt = buildSystemPrompt();
    const userPrompt = buildUserPrompt({
      ...body,
      dailyTaskCount: dailyCount,
      strategies,
      routine,
    });

    let aiTasks: DailyTask[];
    try {
      const aiResponse = await callDeepSeek(systemPrompt, userPrompt);
      aiTasks = extractJSON(aiResponse);
    } catch (err) {
      return NextResponse.json(
        { error: `AI 生成失败: ${String(err)}` },
        { status: 500 },
      );
    }

    if (!Array.isArray(aiTasks) || aiTasks.length === 0) {
      return NextResponse.json(
        { error: 'AI 返回的任务列表为空' },
        { status: 500 },
      );
    }

    // ── 4. 删除同一周计划下的旧任务 ──
    await supabaseAdmin
      .from('daily_tasks')
      .delete()
      .eq('weekly_plan_id', plan.id);

    // ── 5. 批量插入 daily_tasks ──
    const tasksToInsert = aiTasks.map((t) => ({
      weekly_plan_id: plan.id,
      family_id: familyId,
      task_date: t.date,
      scene: t.scene,
      scheduled_time: t.time,
      strategy: t.strategy,
      target_word: t.targetWord,
      prompt_card: { instruction: t.instruction },
      status: 'pending' as const,
    }));

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('daily_tasks')
      .insert(tasksToInsert)
      .select();

    if (insertError) {
      return NextResponse.json(
        { error: `批量插入任务失败: ${insertError.message}` },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      taskCount: inserted?.length ?? 0,
      message: `成功生成${inserted?.length ?? 0}个微任务，覆盖7天`,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `服务器内部错误: ${String(error)}` },
      { status: 500 },
    );
  }
}
