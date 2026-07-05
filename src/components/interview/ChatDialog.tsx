import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Card,
  ScrollArea,
  Textarea,
  Button,
  Group,
  Text,
  Stack,
  Badge,
  Loader,
  Divider,
  Box,
  Paper,
  Center,
} from '@mantine/core';
import {
  IconSend,
  IconSparkles,
  IconUser,
  IconRobot,
  IconMessageQuestion,
} from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';

/* ============================
   类型定义
   ============================ */

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatDialogProps {
  jobTitle: string;
  company: string;
  jobDescription?: string;
  question: string; // 面试问题
  questionId?: string; // 问题ID，用于保存回答和反馈
}

/* ============================
   ChatDialog 组件
   ============================ */

const ChatDialog: React.FC<ChatDialogProps> = ({
  jobTitle,
  company,
  jobDescription,
  question,
  questionId,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // 构建 system context
  const buildSystemContext = useCallback((): string => {
    const lines: string[] = [
      '你是一位资深面试教练，正在帮助候选人准备面试。你的任务是帮助候选人打磨回答、提供反馈并模拟追问。',
      '',
      '【当前面试问题】',
      question,
      '',
      '【目标职位】',
      jobTitle,
      '',
      '【目标公司】',
      company,
    ];
    if (jobDescription && jobDescription.trim()) {
      lines.push('', '【职位描述（JD）】', jobDescription.trim());
    }
    lines.push(
      '',
      '【要求】',
      '1. 请结合上述背景信息（职位/公司/JD）给出有针对性的建议；',
      '2. 回答要简洁专业，使用中文；',
      '3. 如果候选人的回答偏离问题或不够结构化，请指出并给出 STAR 框架的改进建议；',
      '4. 必要时可以提出一个追问，模拟真实面试节奏。',
    );
    return lines.join('\n');
  }, [question, jobTitle, company, jobDescription]);

  // 调用 AI
  const callAI = useCallback(
    async (conversation: ChatMessage[]): Promise<string> => {
      const payload: Array<{ role: string; content: string }> = [
        { role: 'system', content: buildSystemContext() },
        ...conversation.map((m) => ({ role: m.role, content: m.content })),
      ];
      return await window.electronAPI.chatWithAI(payload);
    },
    [buildSystemContext],
  );

  // 自动滚动到底部
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading, evaluating]);

  // 发送消息
  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading || evaluating) return;

    const userMsg: ChatMessage = { role: 'user', content: text };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    try {
      const response = await callAI(nextMessages);
      setMessages([...nextMessages, { role: 'assistant', content: response }]);
    } catch (err) {
      console.error('AI 对话失败:', err);
      notifications.show({
        title: '对话失败',
        message: 'AI 回复失败，请检查网络和 API 配置',
        color: 'red',
      });
    } finally {
      setLoading(false);
    }
  };

  // AI 点评我的回答
  const handleEvaluate = async () => {
    if (loading || evaluating) return;

    // 优先取输入框中尚未发送的内容作为回答
    const pendingText = input.trim();
    let conversationForEval: ChatMessage[] = [...messages];
    let answerText = '';

    if (pendingText) {
      conversationForEval = [...messages, { role: 'user', content: pendingText }];
      answerText = pendingText;
      setInput('');
    } else {
      // 否则取最近一条用户消息
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      if (!lastUser) {
        notifications.show({
          title: '暂无回答',
          message: '请先输入你的回答，AI 才能进行点评',
          color: 'yellow',
        });
        return;
      }
      answerText = lastUser.content;
    }

    setMessages([...conversationForEval, { role: 'assistant', content: '正在评估你的回答...' }]);
    setEvaluating(true);
    try {
      const evalConversation: ChatMessage[] = [
        ...conversationForEval,
        {
          role: 'user',
          content:
            '请对候选人上面的回答进行专业点评：1) 指出优点；2) 指出不足；3) 给出具体改进建议；4) 提供一个参考答案（使用 STAR 框架）。',
        },
      ];
      const response = await callAI(evalConversation);
      setMessages([
        ...conversationForEval,
        { role: 'assistant', content: response },
      ]);

      // 保存回答和 AI 反馈到问题记录
      if (questionId) {
        try {
          await window.electronAPI.updateInterviewQuestion(questionId, {
            user_answer: answerText,
            ai_feedback: response,
          });
          notifications.show({
            title: '已保存',
            message: '回答与 AI 点评已保存到问题记录',
            color: 'green',
            autoClose: 2500,
          });
        } catch (err) {
          console.error('保存回答和反馈失败:', err);
          notifications.show({
            title: '保存失败',
            message: '回答与点评未能保存到问题记录',
            color: 'orange',
            autoClose: 2500,
          });
        }
      }
    } catch (err) {
      console.error('AI 点评失败:', err);
      // 移除占位消息
      setMessages(conversationForEval);
      notifications.show({
        title: '点评失败',
        message: 'AI 点评失败，请检查网络和 API 配置',
        color: 'red',
      });
    } finally {
      setEvaluating(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Ctrl/Cmd + Enter 发送
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <Card withBorder radius="md" padding="sm" bg="gray.0">
      <Stack gap="sm">
        {/* 上下文信息条 */}
        <Group gap="xs" wrap="wrap">
          <Badge size="sm" color="blue" variant="light" leftSection={<IconMessageQuestion size={12} />}>
            {question.length > 28 ? `${question.slice(0, 28)}...` : question}
          </Badge>
          <Badge size="sm" color="teal" variant="light">
            {jobTitle}
          </Badge>
          <Badge size="sm" color="grape" variant="light">
            {company}
          </Badge>
        </Group>

        <Divider />

        {/* 对话历史 */}
        <Box>
          <ScrollArea h={300} type="auto" offsetScrollbars>
            <Stack gap="sm" pr="xs">
              {messages.length === 0 && !loading && (
                <Center py="lg">
                  <Stack align="center" gap="xs">
                    <IconRobot size={32} color="var(--mantine-color-dimmed)" stroke={1.5} />
                    <Text size="sm" c="dimmed" ta="center">
                      开始与 AI 面试教练对话
                      <br />
                      输入你的回答，或直接点击「AI 点评我的回答」
                    </Text>
                  </Stack>
                </Center>
              )}

              {messages.map((msg, idx) => (
                <MessageBubble key={idx} message={msg} />
              ))}

              {loading && (
                <Group gap="xs" align="flex-start">
                  <IconRobot size={18} color="var(--mantine-color-blue-6)" />
                  <Paper p="sm" radius="md" bg="blue.1" withBorder>
                    <Loader size="xs" />
                    <Text size="xs" c="dimmed" ml="xs" span>
                      AI 正在思考...
                    </Text>
                  </Paper>
                </Group>
              )}

              {evaluating && (
                <Group gap="xs" align="flex-start">
                  <IconSparkles size={18} color="var(--mantine-color-violet-6)" />
                  <Paper p="sm" radius="md" bg="violet.1" withBorder>
                    <Loader size="xs" />
                    <Text size="xs" c="dimmed" ml="xs" span>
                      AI 正在评估你的回答...
                    </Text>
                  </Paper>
                </Group>
              )}

              <div ref={bottomRef} />
            </Stack>
          </ScrollArea>
        </Box>

        <Divider />

        {/* 输入区 */}
        <Textarea
          placeholder="输入你的回答或问题...（Ctrl + Enter 发送）"
          autosize
          minRows={2}
          maxRows={5}
          value={input}
          onChange={(e) => setInput(e.currentTarget.value)}
          onKeyDown={handleKeyDown}
          disabled={loading || evaluating}
        />

        <Group justify="space-between" gap="sm">
          <Button
            variant="light"
            color="violet"
            size="sm"
            leftSection={<IconSparkles size={16} />}
            onClick={handleEvaluate}
            loading={evaluating}
            disabled={loading}
          >
            AI 点评我的回答
          </Button>
          <Button
            size="sm"
            leftSection={<IconSend size={16} />}
            onClick={handleSend}
            loading={loading}
            disabled={evaluating || !input.trim()}
          >
            发送
          </Button>
        </Group>
      </Stack>
    </Card>
  );
};

/* ============================
   消息气泡子组件
   ============================ */

const MessageBubble: React.FC<{ message: ChatMessage }> = ({ message }) => {
  const isUser = message.role === 'user';
  return (
    <Group gap="xs" align="flex-start" justify={isUser ? 'flex-end' : 'flex-start'} wrap="nowrap">
      {!isUser && <IconRobot size={18} color="var(--mantine-color-blue-6)" />}
      <Paper
        p="sm"
        radius="md"
        bg={isUser ? 'blue.1' : 'white'}
        withBorder
        maw="80%"
        style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
      >
        <Group gap={4} mb={4}>
          <IconUser size={12} color={isUser ? 'var(--mantine-color-blue-6)' : 'var(--mantine-color-dimmed)'} />
          <Text size="xs" fw={600} c={isUser ? 'blue.7' : 'dimmed'}>
            {isUser ? '我' : 'AI 教练'}
          </Text>
        </Group>
        <Text size="sm">{message.content}</Text>
      </Paper>
    </Group>
  );
};

export default ChatDialog;
