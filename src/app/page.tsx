'use client';

import { GameProvider, useGame } from '@/context/GameContext';
import StartScreen from '@/components/StartScreen';
import GameScreen from '@/components/GameScreen';
import GameOverScreen from '@/components/GameOverScreen';

function GameRouter() {
  const { gameState } = useGame();

  // 游戏未开始 → 开始界面
  if (gameState.step === 0) {
    return <StartScreen />;
  }

  // 游戏结束 → 结束界面
  if (gameState.gameOver && gameState.messages.length > 0) {
    // 等待结束对话生成完成
    const partnerMessages = gameState.messages.filter(
      (m) => m.role === 'partner',
    );
    // 结束对话已生成（至少有2条对方消息：第一条+结束消息）
    if (partnerMessages.length >= 2 || gameState.messages.length >= 3) {
      return <GameOverScreen />;
    }
  }

  // 游戏进行中 → 游戏界面
  return <GameScreen />;
}

export default function Home() {
  return (
    <GameProvider>
      <GameRouter />
    </GameProvider>
  );
}
