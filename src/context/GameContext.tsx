'use client';

import {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import {
  type GameState,
  type Gender,
  type Scenario,
  type VoiceType,
  type Option,
  INITIAL_AFFECTION,
} from '@/types/game';

interface GameContextType {
  gameState: GameState;
  setGender: (gender: Gender) => void;
  setScenario: (scenario: Scenario) => void;
  setVoiceType: (voiceType: VoiceType) => void;
  startGame: () => void;
  selectOption: (option: Option) => void;
  addPartnerMessage: (content: string, options: Option[]) => void;
  resetGame: () => void;
  setIsLoading: (loading: boolean) => void;
  isLoading: boolean;
}

const initialGameState: GameState = {
  step: 0,
  affection: INITIAL_AFFECTION,
  gender: null,
  scenario: null,
  voiceType: null,
  messages: [],
  currentOptions: [],
  gameOver: false,
  won: false,
};

const GameContext = createContext<GameContextType | undefined>(undefined);

export function GameProvider({ children }: { children: ReactNode }) {
  const [gameState, setGameState] = useState<GameState>(initialGameState);
  const [isLoading, setIsLoading] = useState(false);

  const setGender = useCallback((gender: Gender) => {
    setGameState((prev) => ({ ...prev, gender }));
  }, []);

  const setScenario = useCallback((scenario: Scenario) => {
    setGameState((prev) => ({ ...prev, scenario }));
  }, []);

  const setVoiceType = useCallback((voiceType: VoiceType) => {
    setGameState((prev) => ({ ...prev, voiceType }));
  }, []);

  // ⚠️ 关键实现要点：使用函数式更新避免闭包陷阱
  const startGame = useCallback(() => {
    setGameState((prev) => {
      const gender = prev.gender;
      const scenario = prev.scenario;
      const voiceType = prev.voiceType;

      if (!gender || !scenario || !voiceType) {
        console.error('Missing game config', { gender, scenario, voiceType });
        return prev;
      }

      return {
        ...prev,
        step: 1,
        messages: [],
        currentOptions: [],
        gameOver: false,
        won: false,
        affection: INITIAL_AFFECTION,
      };
    });
  }, []);

  const selectOption = useCallback((option: Option) => {
    setGameState((prev) => {
      // 添加用户选择的消息
      const newMessages = [
        ...prev.messages,
        { role: 'user' as const, content: option.content },
      ];

      // 更新好感度
      let newAffection = prev.affection + option.score;
      newAffection = Math.max(-50, Math.min(100, newAffection));

      const newStep = prev.step + 1;

      // 检查游戏是否结束
      let gameOver = false;
      let won = false;

      if (newAffection >= 80) {
        gameOver = true;
        won = true;
      } else if (newAffection < -50) {
        gameOver = true;
        won = false;
      } else if (newStep > 10) {
        gameOver = true;
        won = newAffection >= 80;
      }

      return {
        ...prev,
        messages: newMessages,
        affection: newAffection,
        step: newStep,
        currentOptions: [],
        gameOver,
        won,
      };
    });
  }, []);

  const addPartnerMessage = useCallback(
    (content: string, options: Option[]) => {
      setGameState((prev) => {
        const newMessages = [
          ...prev.messages,
          { role: 'partner' as const, content },
        ];
        return {
          ...prev,
          messages: newMessages,
          currentOptions: options,
        };
      });
    },
    [],
  );

  const resetGame = useCallback(() => {
    setGameState(initialGameState);
    setIsLoading(false);
  }, []);

  return (
    <GameContext.Provider
      value={{
        gameState,
        setGender,
        setScenario,
        setVoiceType,
        startGame,
        selectOption,
        addPartnerMessage,
        resetGame,
        setIsLoading,
        isLoading,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
}
