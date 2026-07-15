import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface TaskCardProps {
  task: {
    id: string;
    scene: string;
    scheduled_time: string;
    strategy: string;
    target_word: string;
    prompt_card: { instruction: string; tips?: string };
    status: string;
  };
  onComplete: (id: string) => void;
}

const sceneEmoji: Record<string, string> = {
  breakfast: '🍳',
  play: '🧸',
  lunch: '🍚',
  bath: '🛁',
  bedtime: '🌙',
};

const strategyConfig: Record<
  string,
  { label: string; className: string }
> = {
  auditory_first: {
    label: '听觉先行',
    className: 'bg-blue-100 text-blue-700',
  },
  bombardment: {
    label: '听觉轰炸',
    className: 'bg-orange-100 text-orange-700',
  },
  naming_wait: {
    label: '命名等待',
    className: 'bg-green-100 text-green-700',
  },
};

export function TaskCard({ task, onComplete }: TaskCardProps) {
  const isCompleted = task.status === 'completed';
  const emoji = sceneEmoji[task.scene] ?? '📋';
  const strategy = strategyConfig[task.strategy];

  return (
    <Card
      className={`relative w-full p-4 transition-colors ${
        isCompleted
          ? 'border-l-4 border-green-400 bg-green-50/60'
          : 'bg-white'
      }`}
    >
      {/* 顶部行：时间 + 场景 */}
      <div className="mb-3 flex items-center gap-2">
        <span className={isCompleted ? 'text-gray-400' : ''}>
          ⏰ {task.scheduled_time}
        </span>
        <span>{emoji}</span>
        <Badge variant={isCompleted ? 'secondary' : 'default'}>
          {task.scene}
        </Badge>
        {isCompleted && (
          <span className="ml-auto text-xs text-green-600">✅ 已完成</span>
        )}
      </div>

      {/* 中间：目标词 + 策略 */}
      <div className="mb-2 flex items-center gap-3">
        <span
          className={`text-xl font-bold ${
            isCompleted ? 'text-gray-400 line-through' : ''
          }`}
        >
          🎯 {task.target_word}
        </span>
        {strategy && (
          <Badge className={strategy.className}>{strategy.label}</Badge>
        )}
      </div>

      {/* 底部：指令 */}
      <p
        className={`text-sm ${
          isCompleted ? 'text-gray-400' : 'text-gray-600'
        }`}
      >
        💬 {task.prompt_card.instruction}
      </p>

      {/* 右侧完成/已完成按钮 */}
      <div className="absolute right-4 top-1/2 -translate-y-1/2">
        {isCompleted ? (
          <Button size="lg" variant="outline" disabled className="cursor-default">
            ✅ 已完成
          </Button>
        ) : (
          <Button size="lg" onClick={() => onComplete(task.id)}>
            ✅ 完成
          </Button>
        )}
      </div>
    </Card>
  );
}
