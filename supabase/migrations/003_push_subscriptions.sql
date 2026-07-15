-- 003_push_subscriptions.sql
-- JITAI 推送引擎：存储浏览器推送订阅

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES families(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 允许按 family_id 查询订阅
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_family_id ON push_subscriptions(family_id);

-- 允许按 endpoint 去重
CREATE UNIQUE INDEX IF NOT EXISTS idx_push_subscriptions_endpoint ON push_subscriptions(endpoint);

-- 开启 RLS
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

-- 允许服务端通过 service_role 管理所有订阅
CREATE POLICY "service_role_all" ON push_subscriptions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 允许家庭用户管理自己的订阅
CREATE POLICY "family_own_subscription" ON push_subscriptions
  FOR ALL
  TO authenticated
  USING (family_id = auth.uid())
  WITH CHECK (family_id = auth.uid());
