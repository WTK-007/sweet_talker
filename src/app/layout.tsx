import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '哄哄模拟器 | AI情侣互动游戏',
  description:
    'AI扮演生气的对象，通过选择对话选项在10轮内把TA哄好！趣味减分选项、情绪化语音，挑战你的哄人技术。',
  keywords: ['哄哄模拟器', 'AI游戏', '情侣互动', '对话游戏'],
  openGraph: {
    title: '哄哄模拟器 | AI情侣互动游戏',
    description: 'AI扮演生气的对象，在10轮内把TA哄好吧！',
    locale: 'zh_CN',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
