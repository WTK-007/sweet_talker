import { NextRequest, NextResponse } from 'next/server';
import { LLMClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';
import type { Message, Gender } from '@/types/game';

interface ChatRequest {
  gender: Gender;
  scenario: string;
  messages: Message[];
  affection: number;
  step: number;
  isGameOver: boolean;
  won: boolean;
}

// 根据好感度判断情绪表现
function getEmotionDescription(affection: number): string {
  if (affection < 0)
    return '非常生气，冷暴力或激烈质问，语气冰冷、刻薄';
  if (affection < 30) return '还在生气，但愿意听你说，语气仍然不满';
  if (affection < 60) return '开始软化，嘴上生气但语气缓和，偶尔嘴硬';
  if (affection < 80)
    return '快被哄好了，可能撒娇或小声说"哼"，但仍需要你保证';
  return '基本原谅了，但还要你保证不再犯，语气温柔但认真';
}

// 从 LLM 响应中提取 partnerMessage（支持多种 key 名和 JSON 外文本）
function extractPartnerMessage(
  text: string,
  parsed: Record<string, unknown>,
): string {
  // 1. 尝试标准 key 名
  const keys = [
    'partnerMessage',
    'partner_message',
    'message',
    'reply',
    'response',
    'content',
    'text',
    'dialogue',
  ];
  for (const key of keys) {
    if (
      parsed[key] &&
      typeof parsed[key] === 'string' &&
      parsed[key].trim().length > 1
    ) {
      return parsed[key].trim();
    }
  }

  // 2. 从原始文本中提取 JSON 之前的内容（LLM 可能把对话放在 JSON 前面）
  const firstBrace = text.indexOf('{');
  if (firstBrace > 0) {
    const beforeJson = text.substring(0, firstBrace).trim();
    const cleaned = beforeJson.replace(/```(?:json)?\s*/g, '').trim();
    if (cleaned.length > 2) {
      return cleaned;
    }
  }

  // 3. 最终回退：使用 LLM 原始输出（去掉 JSON 部分）
  const stripped = text
    .replace(/\{[\s\S]*\}/, '')
    .replace(/```[\s\S]*?```/g, '')
    .trim();
  if (stripped.length > 2) {
    return stripped;
  }

  return '哼，你说的什么我都不想听...';
}

// 从 LLM 响应中提取 JSON - 支持多种格式
function extractJSON(text: string): string | null {
  // 尝试直接解析
  try {
    JSON.parse(text);
    return text;
  } catch {
    // 继续
  }
  // 尝试从 markdown 代码块中提取
  const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (codeBlockMatch) {
    try {
      JSON.parse(codeBlockMatch[1]);
      return codeBlockMatch[1];
    } catch {
      // 继续
    }
  }
  // 尝试找到第一个 { 和最后一个 } 之间的内容
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    const extracted = text.substring(firstBrace, lastBrace + 1);
    try {
      JSON.parse(extracted);
      return extracted;
    } catch {
      // 尝试修复常见问题：末尾多余的逗号或字符
      const fixed = extracted
        .replace(/,\s*}/g, '}')
        .replace(/,\s*]/g, ']');
      try {
        JSON.parse(fixed);
        return fixed;
      } catch {
        // 继续
      }
    }
  }
  return null;
}

// 降级响应
function getFallbackResponse() {
  return {
    partnerMessage: '（别过头去）你说什么我都不想听...',
    options: [
      { id: 'fb1', content: '对不起，我知道错了', score: 10 },
      { id: 'fb2', content: '我保证以后不会再这样了', score: 8 },
      { id: 'fb3', content: '你别生气了嘛', score: -5 },
      { id: 'fb4', content: '我也有我的苦衷啊', score: -10 },
      {
        id: 'fb5',
        content: '要不咱们分手吧（开玩笑的！）',
        score: -20,
      },
      {
        id: 'fb6',
        content: '你看那边有个飞碟！趁机溜走',
        score: -25,
      },
    ],
  };
}

export async function POST(request: NextRequest) {
  try {
    const body: ChatRequest = await request.json();
    const { gender, scenario, messages, affection, step, isGameOver, won } =
      body;

    const pronoun = gender === 'female' ? '她' : '他';
    const emotion = getEmotionDescription(affection);

    // ⚠️ 关键实现要点：构建对话历史必须包含所有消息
    const chatHistory = messages.map((msg) => ({
      role: msg.role === 'partner' ? ('assistant' as const) : ('user' as const),
      content: msg.content,
    }));

    const systemPrompt = `你是一个情侣互动游戏中的角色。你正在生气，用户需要通过选择对话选项来哄好你。

## 你的角色设定
- 你的性别是${gender === 'female' ? '女' : '男'}，用户用"${pronoun}"称呼你
- 当前场景：${scenario}
- 你当前的情绪状态：${emotion}
- 当前好感度：${affection}（范围 -50 到 100）
- 当前是第${step}轮（共10轮）

## 对话规则
1. 你的回复必须自然、口语化，像真人说话一样
2. 可以用括号表示动作和表情，如（甩开你的手）（眼眶泛红）
3. 根据当前好感度调整你的语气和态度
4. 对话要连贯，记住之前说过的内容，不要重复
5. 每次只说一段话，控制在30-80字之间
6. 不要直接说好感度数字
7. 严格按照JSON格式输出，不要加任何其他文字

## 选项生成规则
你必须同时生成6个回复选项供用户选择：
- 2个加分选项（+5到+20）：真诚道歉、具体弥补方案、提起共同回忆等暖心话语
- 2个普通减分选项（-5到-15）：敷衍、转移话题、找借口等
- 2个奇葩搞笑选项（-10到-30）：离谱到好笑的回答，增加游戏趣味性

## 输出格式（严格遵守JSON格式，不要用markdown包裹，不要在JSON前后加任何文字）
{"partnerMessage": "你的回复内容", "options": [{"id": "opt1", "content": "选项内容", "score": 分数值}, {"id": "opt2", "content": "选项内容", "score": 分数值}, {"id": "opt3", "content": "选项内容", "score": 分数值}, {"id": "opt4", "content": "选项内容", "score": 分数值}, {"id": "opt5", "content": "选项内容", "score": 分数值}, {"id": "opt6", "content": "选项内容", "score": 分数值}]}

选项顺序必须随机打乱，不要把加分选项都放前面。score只能是整数。`;

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config({ timeout: 30000 });
    const client = new LLMClient(config, customHeaders);

    // 游戏结束时的特殊处理
    if (isGameOver) {
      const endPrompt = `${systemPrompt}\n\n游戏已经结束，${won ? '用户成功哄好了你' : '用户没能哄好你'}。请生成一段${won ? '甜蜜温馨' : '绝情冷漠'}的结束对话，不需要生成选项。输出格式：{"partnerMessage": "结束对话内容", "options": []}`;

      const llmMessages = [
        { role: 'system' as const, content: endPrompt },
        ...chatHistory,
      ];

      const response = await client.invoke(llmMessages, {
        temperature: 0.9,
      });

      const jsonStr = extractJSON(response.content);
      if (jsonStr) {
        const parsed = JSON.parse(jsonStr);
        const partnerMessage = extractPartnerMessage(
          response.content,
          parsed,
        );
        return NextResponse.json({
          partnerMessage: partnerMessage || response.content,
          options: [],
        });
      }

      // JSON 提取失败，直接用原始内容
      return NextResponse.json({
        partnerMessage: response.content,
        options: [],
      });
    }

    // 正常游戏对话
    const llmMessages = [
      { role: 'system' as const, content: systemPrompt },
      ...chatHistory,
    ];

    const response = await client.invoke(llmMessages, {
      temperature: 0.9,
    });

    const jsonStr = extractJSON(response.content);
    let partnerMessage = '';
    let options: Array<{ id: string; content: string; score: number }> = [];

    if (jsonStr) {
      const parsed = JSON.parse(jsonStr);
      partnerMessage = extractPartnerMessage(response.content, parsed);
      // 尝试多种 key 名提取 options
      options =
        (parsed.options as Array<{ id: string; content: string; score: number }>) ||
        (parsed.choices as Array<{ id: string; content: string; score: number }>) ||
        (parsed.items as Array<{ id: string; content: string; score: number }>) ||
        [];
    }

    // 如果 JSON 解析后 partnerMessage 仍为空，尝试用原始文本
    if (!partnerMessage || partnerMessage.length <= 1) {
      partnerMessage = extractPartnerMessage(response.content, {});
    }

    if (options.length === 0) {
      // options 为空说明可能是格式问题，返回降级内容
      console.error(
        'LLM response missing options, raw:',
        response.content.substring(0, 300),
      );
      const fallback = getFallbackResponse();
      return NextResponse.json({
        partnerMessage: partnerMessage || fallback.partnerMessage,
        options: fallback.options,
      });
    }

    return NextResponse.json({ partnerMessage, options });
  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(getFallbackResponse(), { status: 200 });
  }
}
