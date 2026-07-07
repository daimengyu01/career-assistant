# CareerAssistant - 大学生 AI 求职助手

![Electron](https://img.shields.io/badge/Electron-33.x-blue?logo=electron)
![React](https://img.shields.io/badge/React-19.x-61dafb?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue?logo=typescript)
![Version](https://img.shields.io/badge/Version-0.2.0-orange)
![License](https://img.shields.io/badge/License-MIT-green)

CareerAssistant 是一款面向大学生的开源 AI 求职辅助桌面软件。上传简历后 AI 自动分析、搜索岗位、评估匹配、生成优化简历和面试准备，全程可视化 AI 思维链，帮你避开招聘陷阱。

## ✨ 核心功能

### 🚀 AI 全自动求职流程（7 步一键完成）
1. **AI 分析简历** — 从简历中提取技能、经历、兴趣等结构化信息
2. **AI 智能搜索** — 根据你的资料生成搜索词，搜索匹配岗位（最多 50 个）
3. **AI 评估匹配** — 对岗位进行 10 维度智能评估（技能、薪资、公司、行业等）
4. **AI 企业评估** — 对推荐岗位的公司进行深度分析（优势、劣势、成长潜力）
5. **自动创建跟踪** — 为高分岗位自动创建投递跟踪记录
6. **生成优化简历** — 为 TOP 岗位生成针对性优化简历
7. **生成面试准备** — 生成 STAR 故事和面试题

> 运行过程中可切换页面，顶部悬浮进度条实时显示进度。完整的 AI 活动日志展示每一步的思维链。

### 🎯 智能职业路径规划
- AI 生成从当前年龄到 45 岁的**详细职业路径**
- 每个阶段：推荐岗位、薪资范围、目标公司、关键技能
- **招聘陷阱预警**：识别"管培生=销售"、"储备干部=流水线"等骗局
- **机会成本分析**：每个阶段说明选错路会浪费什么
- **每个年龄阶段旁有文本框**：可随时向 AI 提问（如"应该考什么证书？"）

### 📄 AI 简历生成器
- **模仿模板**：上传一份你喜欢的简历 PDF，AI 模仿它的风格用你的信息生成新简历
- **AI 优化**：针对目标职位 JD 注入关键词，提高简历匹配度
- **历史记录**：管理所有生成过的简历

### 🧠 个人评估
- **MBTI 性格测试**：28 题精简问卷
- **五大人格分析**：外向性、开放性、尽责性、宜人性、神经质
- **霍兰德职业兴趣**：发现你的职业兴趣倾向
- **AI 洞察**：基于评估结果的个性化分析报告

### 🏢 企业评估
- **AI 公司分析**：输入公司名，AI 自动分析行业、规模、优劣势
- **多维度评分**：稳定性、晋升路径、文化匹配、成长潜力
- **数据导入**：支持 JSON/CSV 批量导入

### 📊 投递跟踪
- 职位投递状态管理
- AI 评估分数记录
- 数据导出 CSV

### 🎤 面试准备
- **STAR 故事生成**：AI 根据你的经历生成面试 STAR 故事
- **面试题生成**：针对目标岗位生成面试题
- **故事管理**：编辑、复用 STAR 故事

## 🛡️ 反骗功能

- **招聘陷阱预警**：基于你的专业和求职意向，识别常见"挂羊头卖狗肉"骗局
- **机会成本提醒**：每个职业阶段的选择成本分析
- **AI 活动透明**：所有 AI 调用的 Prompt 和返回结果都可查看，避免 AI 幻觉

## 🚀 快速开始

### 环境要求
- Node.js >= 18.x
- npm >= 9.x

### 安装 & 运行
```bash
# 克隆项目
git clone https://github.com/daimengyu01/career-assistant.git
cd career-assistant

# 安装依赖
npm install

# 开发模式启动
npm run dev
```

### 首次使用
1. 打开应用后，进入 **AI 配置** 添加 AI 服务商（支持 OpenAI / DeepSeek / Ollama 等）
2. 上传简历或填写个人情况
3. 点击 **🚀 AI 全自动** 一键启动全流程

### 构建打包
```bash
npm run build           # 构建
npm run dist:win        # 打包 Windows 安装版
npx electron out/main/index.js  # 免安装版直接运行
```

## 🛠 技术栈

| 类别 | 技术 |
|------|------|
| 桌面框架 | Electron 33.x |
| 前端框架 | React 19.x + TypeScript 5.x |
| 构建工具 | electron-vite + Vite 5.x |
| UI 组件 | Mantine 7.x + Tabler Icons |
| 状态管理 | Zustand |
| 数据库 | SQLite (sql.js) + 本地文件 |
| AI 接口 | OpenAI 兼容 API（支持多种服务商） |
| PDF 处理 | pdfjs-dist |
| 加密存储 | electron-store |

## 📁 项目结构

```
career-assistant/
├── electron/                  # Electron 主进程
│   ├── main/
│   │   ├── ipc/               # IPC 处理器（ai, user, crawler, company...）
│   │   ├── db/                # SQLite 数据库
│   │   └── config.ts          # 配置管理
│   └── preload/               # 预加载脚本（API 桥接）
├── src/                       # React 前端
│   ├── components/
│   │   ├── autopilot/         # 🚀 AI 全自动流程
│   │   ├── assessment/        # 🧠 个人评估（MBTI/五大人格/兴趣）
│   │   ├── recommendation/    # 🎯 职业路径规划
│   │   ├── resume/            # 📄 简历生成器
│   │   ├── company/           # 🏢 企业评估
│   │   ├── tracker/           # 📊 投递跟踪
│   │   ├── interview/         # 🎤 面试准备
│   │   ├── scan/              # 职位扫描
│   │   ├── settings/          # AI 配置/数据源/备份
│   │   └── common/            # 通用组件（AIActivityLog, DisclaimerDialog...）
│   ├── stores/                # Zustand 全局状态
│   ├── services/ai/           # AI 服务适配层
│   └── types/                 # TypeScript 类型定义
└── docs/                      # 文档
```

## 🔐 数据隐私

- 所有用户数据**存储在本地** SQLite 数据库
- API Key 使用 **AES 加密**存储（electron-store，密钥由系统生成）
- 简历、个人资料等敏感数据**不会上传到 GitHub**
- AI 评估由用户自行控制（使用自己的 API Key）
- CSP 防护：生产环境注入 Content-Security-Policy，限制脚本来源
- SSRF 防护：AI 服务商 baseUrl 校验，禁止内网/本地地址

## 🔧 故障排查

**PDF 上传失败？** — Electron sandbox 模式下 file.path 可能为空，已自动 fallback 到 ArrayBuffer 方式提取。

**AI 评估报错？** — 如果 AI 返回非标准 JSON，系统会自动修复并返回默认评分，不会中断流程。

**搜索没有结果？** — 无需配置外部搜索源，AI 会自动搜索匹配的真实岗位。

## 📄 开源协议

MIT License. 详见 [LICENSE](LICENSE)

## 📞 联系方式

- [GitHub Issues](https://github.com/daimengyu01/career-assistant/issues)
- [GitHub Discussions](https://github.com/daimengyu01/career-assistant/discussions)

---

**Made with ❤️ by CareerAssistant Team**
