// 本地测试：手动触发推送检查
async function testCron() {
  const res = await fetch('http://localhost:3000/api/push/cron?secret=avt-cron-2024')
  const data = await res.json()
  console.log('Cron result:', data)
}

testCron()
