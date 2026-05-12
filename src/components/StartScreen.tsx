'use client';

import { useGame } from '@/context/GameContext';
import {
  SCENARIOS,
  VOICE_CONFIG,
  type Gender,
  type VoiceType,
} from '@/types/game';
import { Heart } from 'lucide-react';

export default function StartScreen() {
  const { gameState, setGender, setScenario, setVoiceType, startGame } =
    useGame();

  // 根据性别过滤语音选项
  const availableVoices = Object.entries(VOICE_CONFIG).filter(
    ([, config]) => config.gender === gameState.gender,
  );

  const canStart =
    gameState.gender && gameState.scenario && gameState.voiceType;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-pink-100 via-purple-50 to-blue-100">
      <div className="w-full max-w-md">
        {/* 标题区域 */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-pink-400 to-purple-500 mb-4 shadow-lg">
            <Heart className="w-10 h-10 text-white fill-white" />
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent">
            哄哄模拟器
          </h1>
          <p className="text-gray-500 mt-2 text-sm">
            在10轮内把生气的TA哄好吧！
          </p>
        </div>

        {/* 配置卡片 */}
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl p-6 space-y-6">
          {/* 选择性别 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              TA的性别
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { value: 'female', label: '女生', emoji: '👩' },
                  { value: 'male', label: '男生', emoji: '👨' },
                ] as const
              ).map((item) => (
                <button
                  key={item.value}
                  onClick={() => {
                    setGender(item.value as Gender);
                    setVoiceType(null as unknown as VoiceType);
                  }}
                  className={`py-3 px-4 rounded-xl border-2 transition-all text-center ${
                    gameState.gender === item.value
                      ? 'border-pink-400 bg-pink-50 text-pink-600 shadow-sm'
                      : 'border-gray-200 bg-white text-gray-600 hover:border-pink-200'
                  }`}
                >
                  <span className="text-2xl block mb-1">{item.emoji}</span>
                  <span className="text-sm font-medium">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 选择场景 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              选择场景
            </label>
            <div className="space-y-2">
              {SCENARIOS.map((scenario) => (
                <button
                  key={scenario.id}
                  onClick={() => setScenario(scenario)}
                  className={`w-full text-left py-3 px-4 rounded-xl border-2 transition-all ${
                    gameState.scenario?.id === scenario.id
                      ? 'border-purple-400 bg-purple-50 shadow-sm'
                      : 'border-gray-200 bg-white hover:border-purple-200'
                  }`}
                >
                  <div className="font-medium text-sm text-gray-800">
                    {scenario.title}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {scenario.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 选择语音 */}
          {gameState.gender && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                选择TA的声音
              </label>
              <div className="grid grid-cols-1 gap-2">
                {availableVoices.map(([key, config]) => (
                  <button
                    key={key}
                    onClick={() => setVoiceType(key as VoiceType)}
                    className={`py-2.5 px-4 rounded-xl border-2 transition-all text-left ${
                      gameState.voiceType === key
                        ? 'border-blue-400 bg-blue-50 shadow-sm'
                        : 'border-gray-200 bg-white hover:border-blue-200'
                    }`}
                  >
                    <span className="text-sm font-medium text-gray-700">
                      {config.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 开始按钮 */}
          <button
            onClick={startGame}
            disabled={!canStart}
            className={`w-full py-3.5 rounded-xl font-bold text-lg transition-all shadow-lg ${
              canStart
                ? 'bg-gradient-to-r from-pink-500 to-purple-500 text-white hover:from-pink-600 hover:to-purple-600 hover:shadow-xl active:scale-[0.98]'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
            }`}
          >
            开始哄人
          </button>
        </div>
      </div>
    </div>
  );
}
