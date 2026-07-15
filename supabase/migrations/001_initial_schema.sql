-- 001_initial_schema.sql
-- 初始数据库模式：6 张核心表（治疗师、家庭、录音文件、周计划、每日微任务、执行日志）

-- 1. therapists（治疗师）
CREATE TABLE therapists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. families（家庭）
CREATE TABLE families (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  therapist_id UUID NOT NULL REFERENCES therapists(id) ON DELETE CASCADE,
  parent_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  parent_name TEXT,
  child_name TEXT,
  child_age_months INTEGER,
  avt_stage TEXT,
  routine JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. audio_files（录音文件，移至此避免外键循环依赖）
CREATE TABLE audio_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  storage_url TEXT,
  duration_seconds INTEGER,
  file_size_kb INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. weekly_plans（周计划）
CREATE TABLE weekly_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  therapist_id UUID NOT NULL REFERENCES therapists(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  stage_name TEXT,
  weekly_goal TEXT,
  target_words TEXT[],
  preferred_strategies TEXT[],
  daily_task_count INTEGER,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. daily_tasks（每日微任务）
CREATE TABLE daily_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  weekly_plan_id UUID NOT NULL REFERENCES weekly_plans(id) ON DELETE CASCADE,
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  task_date DATE NOT NULL,
  scene TEXT,
  scheduled_time TEXT,
  strategy TEXT,
  target_word TEXT,
  prompt_card JSONB,
  status TEXT NOT NULL DEFAULT 'pending',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. execution_logs（执行日志）
CREATE TABLE execution_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES daily_tasks(id) ON DELETE CASCADE,
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  duration_seconds INTEGER,
  notes TEXT,
  audio_file_id UUID REFERENCES audio_files(id) ON DELETE SET NULL,
  parent_mood TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
