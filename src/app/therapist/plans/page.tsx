'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';

// ─── Zod Schema ────────────────────────────────────────────

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const formSchema = z.object({
  childName: z.string().min(1, '请输入孩子姓名'),
  avtStage: z.string().min(1, '请选择当前康复阶段'),
  weeklyGoal: z.string().min(1, '请输入本周训练目标'),
  targetWords: z.string().min(1, '请输入目标词汇'),
  dailyTaskCount: z.string().min(1, '请选择每日微任务数'),
  strategies: z.array(z.string()).min(1, '请至少选择一种策略'),
  routine: z.object({
    breakfast: z.string().regex(timeRegex, '请选择有效时间'),
    play: z.string().regex(timeRegex, '请选择有效时间'),
    lunch: z.string().regex(timeRegex, '请选择有效时间'),
    bath: z.string().regex(timeRegex, '请选择有效时间'),
    bedtime: z.string().regex(timeRegex, '请选择有效时间'),
  }),
});

type FormValues = z.infer<typeof formSchema>;

// ─── 常量 ──────────────────────────────────────────────────

const AVT_STAGES = [
  { value: '1', label: '第1阶段：听觉察觉' },
  { value: '2', label: '第2阶段：听觉分辨' },
  { value: '3', label: '第3阶段：听觉确认' },
  { value: '4', label: '第4阶段：听觉理解' },
];

const DAILY_COUNT_OPTIONS = [
  { value: '1', label: '1个/天' },
  { value: '2', label: '2个/天' },
  { value: '3', label: '3个/天' },
  { value: '4', label: '4个/天' },
  { value: '5', label: '5个/天' },
];

const STRATEGY_OPTIONS = [
  { value: 'auditory_first', label: '🔵 听觉先行', desc: '先说声音再展示' },
  { value: 'auditory_bombardment', label: '🟠 听觉轰炸', desc: '密集重复关键词' },
  { value: 'naming_wait', label: '🟢 命名等待', desc: '命名后等回应' },
];

const ROUTINE_FIELDS: { key: keyof FormValues['routine']; label: string }[] = [
  { key: 'breakfast', label: '早餐时间' },
  { key: 'play', label: '游戏时间' },
  { key: 'lunch', label: '午餐时间' },
  { key: 'bath', label: '洗澡时间' },
  { key: 'bedtime', label: '睡前时间' },
];

// ─── 页面组件 ──────────────────────────────────────────────

export default function TherapistPlansPage() {
  const [submitting, setSubmitting] = useState(false);
  const [progressText, setProgressText] = useState('');

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      childName: '',
      avtStage: '',
      weeklyGoal: '',
      targetWords: '',
      dailyTaskCount: '3',
      strategies: ['auditory_first'],
      routine: {
        breakfast: '07:30',
        play: '10:00',
        lunch: '12:00',
        bath: '18:00',
        bedtime: '20:00',
      },
    },
  });

  const selectedStrategies = watch('strategies');

  const toggleStrategy = (value: string) => {
    const current = selectedStrategies ?? [];
    if (current.includes(value)) {
      setValue(
        'strategies',
        current.filter((s) => s !== value),
        { shouldValidate: true },
      );
    } else {
      setValue('strategies', [...current, value], { shouldValidate: true });
    }
  };

  const onSubmit = async (data: FormValues) => {
    setSubmitting(true);
    setProgressText('正在创建周计划...');

    try {
      const targetWordsArray = data.targetWords
        .split(/[,，、\s]+/)
        .map((w) => w.trim())
        .filter(Boolean);

      const payload = {
        childName: data.childName,
        childAgeMonths: 36,
        avtStage: Number(data.avtStage),
        weeklyGoal: data.weeklyGoal,
        targetWords: targetWordsArray,
        dailyTaskCount: Number(data.dailyTaskCount),
        strategies: data.strategies,
        routine: {
          breakfast: data.routine.breakfast,
          play: data.routine.play,
          lunch: data.routine.lunch,
          bath: data.routine.bath,
          bedtime: data.routine.bedtime,
        },
      };

      setProgressText('AI 拆解中...');

      const res = await fetch('/api/tasks/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error ?? '生成失败');
      }

      toast.success(`成功生成并保存${json.taskCount}个微任务，覆盖7天`);

      // 重置表单
      setValue('childName', '');
      setValue('weeklyGoal', '');
      setValue('targetWords', '');
      setValue('avtStage', '');
      setProgressText('');
    } catch (err) {
      toast.error(String(err));
    } finally {
      setSubmitting(false);
      setProgressText('');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 页面标题区 */}
      <div className="sticky top-0 z-10 bg-white p-4 shadow-sm">
        <h1 className="text-lg font-bold">📝 制定周训练计划</h1>
        <p className="mt-1 text-sm text-gray-500">
          填写儿童信息和本周目标 → 由 AI 自动拆解为家长每天可执行的微任务卡片
        </p>
      </div>

      <div className="mx-auto max-w-lg px-4 py-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* ── 卡片1：儿童信息与周目标 ── */}
          <Card className="p-5">
            <h2 className="mb-4 text-base font-semibold text-gray-800">
              🧒 儿童信息与周目标
            </h2>
            <div className="space-y-4">
              <Input
                label="孩子姓名"
                placeholder="小名即可，如：小明"
                error={errors.childName?.message}
                {...register('childName')}
              />

              <Select
                label="当前康复阶段"
                placeholder="请选择阶段"
                options={AVT_STAGES}
                error={errors.avtStage?.message}
                {...register('avtStage')}
              />

              <Textarea
                label="本周训练目标"
                placeholder="例如：在日常生活中理解和回应常见物品名称"
                rows={3}
                error={errors.weeklyGoal?.message}
                {...register('weeklyGoal')}
              />
            </div>
          </Card>

          {/* ── 卡片2：目标词汇与策略 ── */}
          <Card className="p-5">
            <h2 className="mb-4 text-base font-semibold text-gray-800">
              🎯 目标词汇与策略
            </h2>
            <div className="space-y-4">
              <Input
                label="目标词汇"
                placeholder="水、苹果、球、猫、狗"
                error={errors.targetWords?.message}
                {...register('targetWords')}
              />

              <Select
                label="每日微任务数"
                options={DAILY_COUNT_OPTIONS}
                error={errors.dailyTaskCount?.message}
                {...register('dailyTaskCount')}
              />

              {/* 推荐策略多选 */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  推荐策略（可多选）
                </label>
                <div className="flex flex-wrap gap-2">
                  <Controller
                    name="strategies"
                    control={control}
                    render={() => (
                      <>
                        {STRATEGY_OPTIONS.map((opt) => {
                          const isSelected = selectedStrategies?.includes(opt.value);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => toggleStrategy(opt.value)}
                              className={`flex flex-col items-center rounded-xl border px-4 py-2.5 text-sm transition-all ${
                                isSelected
                                  ? 'border-blue-500 bg-blue-50 shadow-sm'
                                  : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                              }`}
                            >
                              <span
                                className={`font-medium ${
                                  isSelected ? 'text-blue-700' : 'text-gray-700'
                                }`}
                              >
                                {opt.label}
                              </span>
                              <span
                                className={`mt-0.5 text-xs ${
                                  isSelected ? 'text-blue-500' : 'text-gray-400'
                                }`}
                              >
                                {opt.desc}
                              </span>
                            </button>
                          );
                        })}
                      </>
                    )}
                  />
                </div>
                {errors.strategies && (
                  <p className="mt-1 text-xs text-red-500">
                    {errors.strategies.message}
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* ── 卡片3：家庭作息时间表 ── */}
          <Card className="p-5">
            <h2 className="mb-4 text-base font-semibold text-gray-800">
              ⏰ 家庭作息时间表
            </h2>
            <div className="space-y-4">
              {ROUTINE_FIELDS.map((field) => (
                <Input
                  key={field.key}
                  label={field.label}
                  type="time"
                  error={errors.routine?.[field.key]?.message}
                  {...register(`routine.${field.key}`)}
                />
              ))}
            </div>
          </Card>

          {/* ── 提交按钮 ── */}
          <Button
            type="submit"
            disabled={submitting}
            size="lg"
            className="w-full"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                {progressText}
              </span>
            ) : (
              '🚀 生成周计划'
            )}
          </Button>
        </form>

        {/* 底部留白 */}
        <div className="pb-20" />
      </div>
    </div>
  );
}
