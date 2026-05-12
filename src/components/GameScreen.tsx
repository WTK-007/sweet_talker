'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useGame } from '@/context/GameContext';
import {
  MAX_ROUNDS,
  WIN_AFFECTION,
  MIN_AFFECTION,
  MAX_AFFECTION,
  VOICE_CONFIG,
  type Option,
} from '@/types/game';
import { Heart, Volume2, VolumeX, Loader2 } from 'lucide-react';

export default function GameScreen() {
  const { gameState, selectOption, addPartnerMessage, setIsLoading, isLoading } =
    useGame();

  // ⚠️ 关键：每条 partner 消息都有独立的语音 URI
  const [audioMap, setAudioMap] = useState<Map<number, string>>(new Map());
  // 当前正在播放的消息索引
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  // 正在加载语音的消息索引集合
  const [loadingAudioIndices, setLoadingAudioIndices] = useState<Set<number>>(
    new Set(),
  );
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isGeneratingRef = useRef(false);
  const lastGeneratedStep = useRef<number>(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isGameEndingRef = useRef(false);
  // 记录已请求过语音的消息索引，避免重复请求
  const requestedAudioRef = useRef<Set<number>>(new Set());

  const pronoun = gameState.gender === 'female' ? '她' : '他';

  // 好感度进度条颜色
  const getBarColor = () => {
    if (gameState.affection < 0) return 'bg-red-500';
    if (gameState.affection < 50) return 'bg-yellow-400';
    if (gameState.affection < WIN_AFFECTION) return 'bg-blue-500';
    return 'bg-green-500';
  };

  // 生成下一轮对话
  const generateNextRound = async () => {
    if (
      isGeneratingRef.current ||
      isLoading ||
      gameState.gameOver ||
      gameState.step === 0
    ) {
      return;
    }

    // 防止重复生成同一轮
    if (lastGeneratedStep.current >= gameState.step) {
      return;
    }

    isGeneratingRef.current = true;
    setIsLoading(true);
    setError(null);
    lastGeneratedStep.current = gameState.step;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gender: gameState.gender,
          scenario: gameState.scenario?.title,
          messages: gameState.messages,
          affection: gameState.affection,
          step: gameState.step,
          isGameOver: false,
          won: false,
        }),
      });

      const data = await response.json();
      addPartnerMessage(data.partnerMessage, data.options || []);
    } catch (err) {
      console.error('Failed to generate dialogue:', err);
      setError('生成对话失败，点击重试');
    } finally {
      isGeneratingRef.current = false;
      setIsLoading(false);
    }
  };

  // 游戏结束时生成结束对话
  const generateEnding = async () => {
    if (isGeneratingRef.current || isGameEndingRef.current) return;

    isGameEndingRef.current = true;
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gender: gameState.gender,
          scenario: gameState.scenario?.title,
          messages: gameState.messages,
          affection: gameState.affection,
          step: gameState.step,
          isGameOver: true,
          won: gameState.won,
        }),
      });

      const data = await response.json();
      addPartnerMessage(data.partnerMessage, []);
    } catch (err) {
      console.error('Failed to generate ending:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // ⚠️ 关键实现要点：轮次变化时触发生成
  useEffect(() => {
    if (gameState.step > 0 && !gameState.gameOver) {
      generateNextRound();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.step, gameState.gameOver]);

  // 游戏结束时生成结束对话
  useEffect(() => {
    if (gameState.gameOver) {
      generateEnding();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.gameOver]);

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState.messages, isLoading]);

  // ⚠️ 关键实现要点：为每条新的 partner 消息生成语音
  useEffect(() => {
    const generateAudioForMessage = async (
      msgIndex: number,
      content: string,
    ) => {
      if (!gameState.voiceType) return;

      const voiceConfig = VOICE_CONFIG[gameState.voiceType];
      if (!voiceConfig) return;

      try {
        const response = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: content,
            speaker: voiceConfig.speaker,
            uid: `game-${gameState.scenario?.id || 'default'}-${msgIndex}`,
          }),
        });

        const data = await response.json();
        if (data.audioUri) {
          setAudioMap((prev) => {
            const next = new Map(prev);
            next.set(msgIndex, data.audioUri);
            return next;
          });
        }
      } catch (err) {
        console.error(`TTS generation failed for message ${msgIndex}:`, err);
      } finally {
        setLoadingAudioIndices((prev) => {
          const next = new Set(prev);
          next.delete(msgIndex);
          return next;
        });
      }
    };

    // 遍历所有 partner 消息，为尚未生成语音的消息生成语音
    gameState.messages.forEach((msg, index) => {
      if (msg.role !== 'partner') return;
      // 已经有语音或已请求过，跳过
      if (audioMap.has(index) || requestedAudioRef.current.has(index)) return;

      requestedAudioRef.current.add(index);
      setLoadingAudioIndices((prev) => {
        const next = new Set(prev);
        next.add(index);
        return next;
      });
      generateAudioForMessage(index, msg.content);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.messages, gameState.voiceType]);

  // 播放/暂停某条消息的语音
  const toggleAudio = useCallback(
    (msgIndex: number) => {
      const uri = audioMap.get(msgIndex);
      if (!uri) return;

      // 正在播放同一条 -> 暂停
      if (playingIndex === msgIndex && audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
        setPlayingIndex(null);
        return;
      }

      // 停止之前的播放
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }

      // 播放新的
      const audio = new Audio(uri);
      audio.onended = () => {
        setPlayingIndex(null);
        audioRef.current = null;
      };
      audio.onerror = () => {
        setPlayingIndex(null);
        audioRef.current = null;
      };
      audio.play();
      audioRef.current = audio;
      setPlayingIndex(msgIndex);
    },
    [audioMap, playingIndex],
  );

  // 选择选项
  const handleSelectOption = (option: Option) => {
    // 停止当前播放
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingIndex(null);
    selectOption(option);
  };

  // 重试
  const handleRetry = () => {
    lastGeneratedStep.current = 0;
    isGeneratingRef.current = false;
    setError(null);
    generateNextRound();
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-pink-100 via-purple-50 to-blue-100">
      {/* 顶部状态栏 */}
      <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-sm border-b border-gray-100 px-4 py-3">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">
              第 {Math.min(gameState.step, MAX_ROUNDS)} 轮 / 共{' '}
              {MAX_ROUNDS} 轮
            </span>
            <div className="flex items-center gap-1">
              <Heart
                className={`w-4 h-4 ${gameState.affection >= WIN_AFFECTION ? 'text-green-500 fill-green-500' : gameState.affection > 0 ? 'text-pink-500 fill-pink-500' : 'text-red-500'}`}
              />
              <span className="text-sm font-medium text-gray-700">
                好感度 {gameState.affection}
              </span>
            </div>
          </div>
          {/* ⚠️ 关键：使用原生 div 实现进度条 */}
          <div className="flex-1 bg-gray-200 rounded-full h-3 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${getBarColor()}`}
              style={{
                width: `${Math.max(0, ((gameState.affection - MIN_AFFECTION) / (MAX_AFFECTION - MIN_AFFECTION)) * 100)}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* 对话区域 */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="max-w-lg mx-auto space-y-4">
          {gameState.messages.map((msg, index) => {
            const isPartner = msg.role === 'partner';
            const hasAudio = audioMap.has(index);
            const isLoadingAudio = loadingAudioIndices.has(index);
            const isCurrentPlaying = playingIndex === index;

            return (
              <div
                key={index}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`flex items-end gap-2 max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  {/* 头像 */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${
                      msg.role === 'user'
                        ? 'bg-blue-500'
                        : 'bg-gradient-to-br from-pink-400 to-purple-500'
                    }`}
                  >
                    {msg.role === 'user' ? '我' : 'TA'}
                  </div>

                  {/* 消息气泡 */}
                  <div
                    className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-blue-500 text-white rounded-br-md'
                        : 'bg-white text-gray-800 rounded-bl-md shadow-sm'
                    }`}
                  >
                    {msg.content}
                  </div>

                  {/* ⚠️ 语音播放按钮：每条 partner 消息都有 */}
                  {isPartner && (hasAudio || isLoadingAudio) && (
                    <button
                      onClick={() => toggleAudio(index)}
                      className="ml-1 mt-1 p-1.5 rounded-full bg-white/80 hover:bg-white shadow-sm transition-all shrink-0 self-end"
                      title={
                        isLoadingAudio
                          ? '语音加载中...'
                          : isCurrentPlaying
                            ? '暂停'
                            : '播放语音'
                      }
                      disabled={isLoadingAudio}
                    >
                      {isLoadingAudio ? (
                        <Loader2 className="w-4 h-4 text-purple-400 animate-spin" />
                      ) : isCurrentPlaying ? (
                        <VolumeX className="w-4 h-4 text-purple-500" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-purple-500" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* 加载动画 */}
          {isLoading && (
            <div className="flex justify-start">
              <div className="flex items-end gap-2">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white bg-gradient-to-br from-pink-400 to-purple-500 shrink-0">
                  TA
                </div>
                <div className="bg-white px-4 py-3 rounded-2xl rounded-bl-md shadow-sm flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-purple-400 animate-spin" />
                  <span className="text-sm text-gray-500">
                    {pronoun}正在思考...
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 错误提示 */}
          {error && (
            <div className="text-center">
              <button
                onClick={handleRetry}
                className="text-sm text-red-500 hover:text-red-600 underline"
              >
                {error}
              </button>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* 选项区域 */}
      {!isLoading && gameState.currentOptions.length > 0 && !gameState.gameOver && (
        <div className="sticky bottom-0 bg-white/90 backdrop-blur-sm border-t border-gray-100 px-4 py-3">
          <div className="max-w-lg mx-auto">
            <div className="grid grid-cols-1 gap-2">
              {gameState.currentOptions.map((option) => (
                <button
                  key={option.id}
                  onClick={() => handleSelectOption(option)}
                  className="w-full text-left py-2.5 px-4 rounded-xl border-2 border-gray-200 bg-white text-sm text-gray-700 hover:border-purple-300 hover:bg-purple-50 hover:text-purple-700 transition-all active:scale-[0.98]"
                >
                  {option.content}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
