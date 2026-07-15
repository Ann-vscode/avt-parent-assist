'use client';

import { useEffect, useState, useCallback } from 'react';
import { TaskCard } from '@/components/TaskCard';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

import { usePushNotification } from '@/hooks/usePushNotification'

interface Task {
  id: string;
  scene: string;
  scheduled_time: string;
  strategy: string;
  target_word: string;
  prompt_card: { instruction: string };
  status: string;
}

interface TodayResponse {
  child_name: string;
  family_id: string;
  tasks: Task[];
}

export default function TodayPage() {
  const [data, setData] = useState<TodayResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/tasks/today');
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error ?? '获取任务失败');
      }
      const json: TodayResponse = await res.json();
      setData(json);
    } catch (err) {
      const message = String(err);
      setError(message);
      toast.error('获取任务失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleComplete = useCallback(async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/${taskId}/complete`, {
        method: 'PATCH',
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error ?? '完成任务失败');
      }
      // 乐观更新：本地改 status
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, status: 'completed' } : t,
          ),
        };
      });
      toast.success('太棒了！完成一个训练任务 🎉');
    } catch (err) {
      toast.error(String(err));
    }
  }, []);

  // 格式化日期
  const today = new Date();
  const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;

  // 进度计算
  const totalCount = data?.tasks.length ?? 0;
  const completedCount =
    data?.tasks.filter((t) => t.status === 'completed').length ?? 0;

  // SVG 圆环参数
  const radius = 50;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;
  const offset =
    totalCount > 0
      ? circumference * (1 - completedCount / totalCount)
      : circumference;

  // Hook 必须放在所有条件 return 之前调用
  const familyId = data?.family_id ?? '';
  const { isSubscribed, isSupported, subscribe } = usePushNotification(familyId)

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-500">加载中...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50">
        <p className="text-gray-500">加载失败，请检查网络连接</p>
        <Button variant="outline" onClick={fetchTasks}>
          重试
        </Button>
      </div>
    );
  }

  const tasks = data?.tasks ?? [];
  const childName = data?.child_name ?? '';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部标题区 */}
      <div className="sticky top-0 z-10 bg-white p-4 shadow-sm">
        <h1 className="text-lg font-bold">
          👶 {childName} 今日训练计划
        </h1>
        <p className="mt-1 text-sm text-gray-500">{dateStr}</p>
        {isSupported && !isSubscribed && (
          <button
            onClick={subscribe}
            className="mt-2 w-full rounded-lg bg-blue-500 px-4 py-2 text-sm text-white transition-colors hover:bg-blue-600"
          >
            🔔 开启推送通知，到点自动提醒
          </button>
        )}
        {isSubscribed && (
          <p className="mt-2 text-sm text-green-600">✅ 已开启推送</p>
        )}
      </div>

      <div className="mx-auto max-w-md px-4 py-6">
        {/* 进度环 */}
        <div className="mb-6 flex flex-col items-center">
          <div className="relative flex items-center justify-center">
            <svg width={120} height={120} className="-rotate-90">
              {/* 背景圆环 */}
              <circle
                cx={60}
                cy={60}
                r={radius}
                fill="none"
                strokeWidth={strokeWidth}
                className="stroke-gray-200"
              />
              {/* 进度圆环 */}
              <circle
                cx={60}
                cy={60}
                r={radius}
                fill="none"
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                className="stroke-green-500"
                strokeLinecap="round"
              />
            </svg>
            {/* 中间文字 */}
            <span className="absolute text-sm font-semibold">
              {completedCount} / {totalCount}
            </span>
          </div>
          <p className="mt-2 text-sm text-gray-500">
            今日完成 {completedCount}/{totalCount}
          </p>
        </div>

        {/* 空状态 */}
        {tasks.length === 0 && (
          <div className="flex flex-col items-center gap-4 py-12 text-center">
            <p className="text-gray-500">
              今天还没有安排任务，请联系治疗师 👩‍⚕️
            </p>
            <Button variant="outline" asChild>
              <a href="tel:">联系治疗师</a>
            </Button>
          </div>
        )}

        {/* 任务列表 */}
        {tasks.length > 0 && (
          <div className="flex flex-col gap-4">
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onComplete={handleComplete}
              />
            ))}
          </div>
        )}

        {/* 底部留白 */}
        <div className="pb-20" />
      </div>
    </div>
  );
}
