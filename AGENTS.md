# 哄哄模拟器 - 项目上下文

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **AI 集成**: coze-coding-dev-sdk (LLM + TTS)
- **状态管理**: React Context API (GameContext)

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts   # 对话生成 API (LLM)
│   │   │   └── tts/route.ts    # 语音合成 API (TTS)
│   │   ├── globals.css         # 全局样式
│   │   ├── layout.tsx          # 全局布局
│   │   └── page.tsx            # 主页面（游戏路由）
│   ├── components/
│   │   ├── ui/                 # shadcn/ui 组件库
│   │   ├── StartScreen.tsx     # 开始界面
│   │   ├── GameScreen.tsx      # 游戏主界面
│   │   └── GameOverScreen.tsx  # 结束界面
│   ├── context/
│   │   └── GameContext.tsx     # 游戏状态管理
│   ├── types/
│   │   └── game.ts             # 类型定义和常量
│   ├── hooks/                  # 自定义 Hooks
│   └── lib/utils.ts            # 通用工具函数
├── next.config.ts
├── package.json
└── tsconfig.json
```

## 核心功能

- **动态对话生成**: LLM 实时生成对话和选项，无预设题库
- **情绪化语音**: TTS 自动生成语音，5种音色可选
- **好感度系统**: 初始值20，范围-50~100，10轮内达到80即胜利
- **6选项/轮**: 2个加分选项 + 2个普通减分 + 2个搞笑选项

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。

## 关键实现要点

1. **闭包陷阱**: GameContext 中 `startGame` 使用函数式更新避免闭包问题
2. **对话历史**: /api/chat 必须包含所有消息（user + partner），否则对话重复
3. **进度条**: 使用原生 div 实现，不用 Progress 组件
4. **语音更新**: 跟踪消息 ID 避免语音不更新问题
5. **防重复生成**: useRef 跟踪 isGenerating 状态
6. **JSON 解析**: extractJSON 支持从 markdown 代码块和混合文本中提取 JSON
7. **TTS 文本清理**: 去掉括号内的动作描述再发送给 TTS

## 开发命令

- 开发: `coze dev` (端口 5000)
- 类型检查: `pnpm ts-check`
- Lint: `pnpm lint:build`
- 构建: `pnpm build`

## API 接口

- `POST /api/chat` - 对话生成 (30秒超时)
- `POST /api/tts` - 语音合成 (15秒超时)
