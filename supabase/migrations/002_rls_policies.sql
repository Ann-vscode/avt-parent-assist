-- 002_rls_policies.sql
-- 行级安全策略：为 6 张核心表配置 RLS
-- 使用 auth.uid() 进行权限控制

-- ============================================================
-- 1. therapists（治疗师）
-- 认证用户只能读写自己的记录
-- ============================================================
ALTER TABLE therapists ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own therapist record" ON therapists
  AS PERMISSIVE
  FOR ALL
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ============================================================
-- 2. families（家庭）
-- 治疗师可读写关联的家庭（therapist_id）
-- 家长可读写自己关联的家庭（parent_user_id）
-- ============================================================
ALTER TABLE families ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own families" ON families
  AS PERMISSIVE
  FOR ALL
  USING (therapist_id = auth.uid() OR parent_user_id = auth.uid())
  WITH CHECK (therapist_id = auth.uid() OR parent_user_id = auth.uid());

-- ============================================================
-- 3. weekly_plans（周计划）
-- 治疗师可读写（直接关联 therapist_id）
-- 家长只读（通过家庭关联）
-- ============================================================
ALTER TABLE weekly_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Therapists can manage weekly plans" ON weekly_plans
  AS PERMISSIVE
  FOR ALL
  USING (therapist_id = auth.uid())
  WITH CHECK (therapist_id = auth.uid());

CREATE POLICY "Parents can view weekly plans" ON weekly_plans
  AS PERMISSIVE
  FOR SELECT
  USING (family_id IN (SELECT id FROM families WHERE parent_user_id = auth.uid()));

-- ============================================================
-- 4. daily_tasks（每日微任务）
-- 治疗师和家长均可读写自己家庭的每日任务
-- ============================================================
ALTER TABLE daily_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage daily tasks by family" ON daily_tasks
  AS PERMISSIVE
  FOR ALL
  USING (family_id IN (SELECT id FROM families WHERE therapist_id = auth.uid() OR parent_user_id = auth.uid()))
  WITH CHECK (family_id IN (SELECT id FROM families WHERE therapist_id = auth.uid() OR parent_user_id = auth.uid()));

-- ============================================================
-- 5. execution_logs（执行日志）
-- 治疗师和家长均可读写自己家庭的执行日志
-- ============================================================
ALTER TABLE execution_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage execution logs by family" ON execution_logs
  AS PERMISSIVE
  FOR ALL
  USING (family_id IN (SELECT id FROM families WHERE therapist_id = auth.uid() OR parent_user_id = auth.uid()))
  WITH CHECK (family_id IN (SELECT id FROM families WHERE therapist_id = auth.uid() OR parent_user_id = auth.uid()));

-- ============================================================
-- 6. audio_files（录音文件）
-- 治疗师和家长均可读写自己家庭的录音文件
-- ============================================================
ALTER TABLE audio_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage audio files by family" ON audio_files
  AS PERMISSIVE
  FOR ALL
  USING (family_id IN (SELECT id FROM families WHERE therapist_id = auth.uid() OR parent_user_id = auth.uid()))
  WITH CHECK (family_id IN (SELECT id FROM families WHERE therapist_id = auth.uid() OR parent_user_id = auth.uid()));
