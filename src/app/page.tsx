import Link from 'next/link'

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4">
      <div className="text-center space-y-6">
        <h1 className="text-4xl font-bold text-gray-900">🎯 AVT 治疗师平台</h1>
        <p className="text-lg text-gray-600 max-w-md">
          欢迎使用 AVT 听损儿童家长日常辅助 AI 工具
        </p>
        <div className="space-y-3">
          <Link
            href="/therapist/plans"
            className="inline-block px-6 py-3 bg-black text-white rounded-lg hover:bg-gray-800 transition"
          >
            前往制定周训练计划 →
          </Link>
        </div>
        <div className="pt-8 text-sm text-gray-400">
          <Link href="/today" className="hover:underline">家长端入口</Link>
        </div>
      </div>
    </div>
  )
}
