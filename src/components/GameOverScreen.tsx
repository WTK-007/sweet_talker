'use client';

import { useState, useEffect, useRef } from 'react';
import { useGame } from '@/context/GameContext';
import { VOICE_CONFIG } from '@/types/game';
import { Heart, RotateCcw, Volume2 } from 'lucide-react';

export default function GameOverScreen() {
  const { gameState, resetGame } = useGame();
  const [audioUri, setAudioUri] = useState<string | undefined>();
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [confetti, setConfetti] = useState<
    Array<{ id: number; x: number; y: number; color: string; delay: number; size: number }>
  >([]);

  const pronoun = gameState.gender === 'female' ? '她' : '他';

  // 获取最后一条对方消息
  const partnerMessages = gameState.messages.filter(
    (m) => m.role === 'partner',
  );
  const lastMessage =
    partnerMessages.length > 0
      ? partnerMessages[partnerMessages.length - 1].content
      : '';

  // 生成撒花/心碎动画
  useEffect(() => {
    if (gameState.won) {
      // 撒花动画
      const items = Array.from({ length: 30 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: -10 - Math.random() * 20,
        color: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#FFD93D'][
          Math.floor(Math.random() * 6)
        ],
        delay: Math.random() * 2,
        size: 6 + Math.random() * 10,
      }));
      setConfetti(items);
    }
  }, [gameState.won]);

  // 生成结束语音
  useEffect(() => {
    const generateEndAudio = async () => {
      if (!gameState.voiceType || !lastMessage) return;

      try {
        const voiceConfig = VOICE_CONFIG[gameState.voiceType];
        if (!voiceConfig) return;

        const response = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: lastMessage,
            speaker: voiceConfig.speaker,
            uid: `ending-${gameState.scenario?.id || 'default'}`,
          }),
        });

        const data = await response.json();
        if (data.audioUri) {
          setAudioUri(data.audioUri);
        }
      } catch (err) {
        console.error('End TTS generation failed:', err);
      }
    };

    generateEndAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.voiceType]);

  const playEndAudio = () => {
    if (!audioUri) return;
    if (audioRef.current) {
      audioRef.current.pause();
    }

    const audio = new Audio(audioUri);
    audio.onended = () => setIsPlaying(false);
    audio.onerror = () => setIsPlaying(false);
    audio.play();
    audioRef.current = audio;
    setIsPlaying(true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-pink-100 via-purple-50 to-blue-100 relative overflow-hidden">
      {/* 撒花动画 */}
      {gameState.won &&
        confetti.map((item) => (
          <div
            key={item.id}
            className="absolute rounded-sm animate-bounce"
            style={{
              left: `${item.x}%`,
              top: `${item.y}%`,
              backgroundColor: item.color,
              width: item.size,
              height: item.size,
              animationDelay: `${item.delay}s`,
              animationDuration: '2s',
              animationIterationCount: 'infinite',
            }}
          />
        ))}

      {/* 心碎动画 - 失败时 */}
      {!gameState.won && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Heart
            className="w-40 h-40 text-red-200 animate-pulse"
            style={{
              animation: 'heartbreak 1.5s ease-in-out infinite',
            }}
          />
        </div>
      )}

      <div className="w-full max-w-md relative z-10">
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 text-center">
          {/* 结果图标 */}
          <div
            className={`inline-flex items-center justify-center w-24 h-24 rounded-full mb-6 ${gameState.won ? 'bg-gradient-to-br from-pink-400 to-purple-500' : 'bg-gradient-to-br from-gray-400 to-gray-500'}`}
          >
            <Heart
              className={`w-12 h-12 text-white ${gameState.won ? 'fill-white' : ''}`}
            />
          </div>

          {/* 结果标题 */}
          <h2
            className={`text-2xl font-bold mb-2 ${gameState.won ? 'text-pink-600' : 'text-gray-600'}`}
          >
            {gameState.won ? '哄好啦！' : '没哄好...'}
          </h2>

          {/* 结果描述 */}
          <p className="text-gray-500 text-sm mb-6">
            {gameState.won
              ? `${pronoun}原谅你了！快去好好珍惜吧~`
              : `${pronoun}不想理你了...再试试看？`}
          </p>

          {/* 最后一条消息 */}
          {lastMessage && (
            <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left">
              <div className="flex items-start gap-2">
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white bg-gradient-to-br from-pink-400 to-purple-500 shrink-0">
                  TA
                </div>
                <div className="flex-1">
                  <p className="text-sm text-gray-700 leading-relaxed">
                    {lastMessage}
                  </p>
                </div>
                {audioUri && (
                  <button
                    onClick={playEndAudio}
                    className="p-1.5 rounded-full hover:bg-gray-100 transition-all shrink-0"
                  >
                    <Volume2
                      className={`w-4 h-4 ${isPlaying ? 'text-purple-500' : 'text-gray-400'}`}
                    />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 分享/重玩提示 */}
          <p className="text-sm text-gray-400 mb-4">
            {gameState.won
              ? '通关了！分享给朋友试试？'
              : '再试一次？换个方式哄TA吧！'}
          </p>

          {/* 重玩按钮 */}
          <button
            onClick={resetGame}
            className="w-full py-3 rounded-xl font-bold text-base bg-gradient-to-r from-pink-500 to-purple-500 text-white hover:from-pink-600 hover:to-purple-600 transition-all shadow-lg hover:shadow-xl active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            再来一次
          </button>
        </div>
      </div>

      {/* 心碎动画 CSS */}
      <style jsx>{`
        @keyframes heartbreak {
          0%,
          100% {
            transform: scale(1);
            opacity: 0.3;
          }
          50% {
            transform: scale(1.1);
            opacity: 0.15;
          }
        }
      `}</style>
    </div>
  );
}
