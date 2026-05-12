import { NextRequest, NextResponse } from 'next/server';
import { TTSClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';

interface TTSRequest {
  text: string;
  speaker: string;
  uid: string;
}

// ⚠️ 关键实现要点：清理文本中的括号内容
function cleanTextForSpeech(text: string): string {
  return text
    .replace(/（[^）]*）/g, '') // 去掉中文括号
    .replace(/\([^)]*\)/g, '') // 去掉英文括号
    .replace(/\[[^\]]*\]/g, '') // 去掉中括号
    .replace(/[「」『』]/g, '') // 去掉其他标点
    .trim();
}

export async function POST(request: NextRequest) {
  try {
    const body: TTSRequest = await request.json();
    const { text, speaker, uid } = body;

    if (!text || !speaker || !uid) {
      return NextResponse.json(
        { error: 'Missing required fields: text, speaker, uid' },
        { status: 400 },
      );
    }

    // 清理文本
    const cleanText = cleanTextForSpeech(text);

    if (!cleanText) {
      return NextResponse.json(
        { error: 'Text is empty after cleaning' },
        { status: 400 },
      );
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config({ timeout: 15000 });
    const client = new TTSClient(config, customHeaders);

    const response = await client.synthesize({
      uid,
      text: cleanText,
      speaker,
      audioFormat: 'mp3',
    });

    return NextResponse.json({
      audioUri: response.audioUri,
      audioSize: response.audioSize,
    });
  } catch (error) {
    console.error('TTS API error:', error);
    // TTS 失败不影响游戏继续
    return NextResponse.json(
      { error: 'TTS synthesis failed', audioUri: '', audioSize: 0 },
      { status: 200 },
    );
  }
}
