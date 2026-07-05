import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box,
  Container,
  Title,
  Text,
  Stack,
  Group,
  Button,
  Card,
  Badge,
  Tabs,
  TextInput,
  Textarea,
  Select,
  MultiSelect,
  Modal,
  ActionIcon,
  SimpleGrid,
  Accordion,
  Tooltip,
  Divider,
  Center,
  Alert,
  Paper,
  Loader,
  Menu,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconPlus,
  IconEdit,
  IconTrash,
  IconLink,
  IconUnlink,
  IconSparkles,
  IconStar,
  IconQuestionMark,
  IconFilter,
  IconSearch,
  IconDotsVertical,
  IconBook,
  IconCheck,
  IconClock,
  IconTag,
  IconBrain,
  IconMessageQuestion,
  IconBriefcase,
  IconBuilding,
  IconArrowLeft,
} from '@tabler/icons-react';
import { useInterviewStore } from '../../stores/useInterviewStore';
import { useUserStore } from '../../stores/useUserStore';
import type { InterviewStory, InterviewQuestion } from '../../services/ai/AIServiceAdapter';
import ChatDialog from './ChatDialog';

/* ============================
   常量
   ============================ */

const QUESTION_TYPE_OPTIONS = [
  { value: 'behavioral', label: '行为面试题' },
  { value: 'technical', label: '技术面试题' },
  { value: 'situational', label: '情景面试题' },
];

const QUESTION_TYPE_COLORS: Record<string, string> = {
  behavioral: 'blue',
  technical: 'orange',
  situational: 'green',
};

const QUESTION_TYPE_LABELS: Record<string, string> = {
  behavioral: '行为',
  technical: '技术',
  situational: '情景',
};

const COMMON_COMPETENCIES = [
  '领导力',
  '团队协作',
  '沟通能力',
  '问题解决',
  '创新能力',
  '抗压能力',
  '时间管理',
  '学习能力',
  '责任心',
  '主动性',
  '适应能力',
  '冲突管理',
  '决策能力',
  '客户服务',
  '项目管理',
];

/* ============================
   STAR 故事表单组件
   ============================ */

interface StoryFormProps {
  opened: boolean;
  onClose: () => void;
  initialValues?: InterviewStory | null;
  onSubmit: (values: Omit<InterviewStory, 'id' | 'created_at' | 'use_count' | 'last_used_at'>) => void;
  existingCompetencies: string[];
  existingTags: string[];
}

const StoryForm: React.FC<StoryFormProps> = ({
  opened,
  onClose,
  initialValues,
  onSubmit,
  existingCompetencies,
  existingTags,
}) => {
  const form = useForm({
    initialValues: {
      title: '',
      competency: '',
      situation: '',
      task: '',
      action: '',
      result: '',
      reflection: '',
      tags: [] as string[],
    },
    validate: {
      title: (value) => (value.trim().length > 0 ? null : '请输入故事标题'),
      competency: (value) => (value.trim().length > 0 ? null : '请选择能力维度'),
      situation: (value) => (value.trim().length > 0 ? null : '请描述情境'),
      task: (value) => (value.trim().length > 0 ? null : '请描述任务'),
      action: (value) => (value.trim().length > 0 ? null : '请描述行动'),
      result: (value) => (value.trim().length > 0 ? null : '请描述结果'),
    },
  });

  useEffect(() => {
    if (opened) {
      if (initialValues) {
        form.setValues({
          title: initialValues.title,
          competency: initialValues.competency,
          situation: initialValues.situation,
          task: initialValues.task,
          action: initialValues.action,
          result: initialValues.result,
          reflection: initialValues.reflection || '',
          tags: initialValues.tags || [],
        });
      } else {
        form.reset();
      }
    }
  }, [opened, initialValues]);

  const competencyOptions = useMemo(() => {
    const combined = new Set([...COMMON_COMPETENCIES, ...existingCompetencies]);
    return Array.from(combined).map((c) => ({ value: c, label: c }));
  }, [existingCompetencies]);

  const tagOptions = useMemo(() => {
    return existingTags.map((t) => ({ value: t, label: t }));
  }, [existingTags]);

  const handleSubmit = (values: typeof form.values) => {
    onSubmit({
      title: values.title.trim(),
      competency: values.competency,
      situation: values.situation.trim(),
      task: values.task.trim(),
      action: values.action.trim(),
      result: values.result.trim(),
      reflection: values.reflection.trim() || undefined,
      tags: values.tags,
    });
    onClose();
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={initialValues ? '编辑STAR故事' : '添加STAR故事'}
      size="lg"
      scrollAreaComponent={undefined}
    >
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack gap="md">
          <TextInput
            label="故事标题"
            placeholder="例：主导校园电商项目上线"
            required
            {...form.getInputProps('title')}
          />

          <Select
            label="能力维度"
            placeholder="选择或输入能力维度"
            data={competencyOptions}
            searchable
            required
            {...form.getInputProps('competency')}
          />

          <Textarea
            label="Situation（情境）"
            placeholder="描述当时的背景和环境..."
            autosize
            minRows={3}
            required
            {...form.getInputProps('situation')}
          />

          <Textarea
            label="Task（任务）"
            placeholder="描述你面临的任务或挑战..."
            autosize
            minRows={3}
            required
            {...form.getInputProps('task')}
          />

          <Textarea
            label="Action（行动）"
            placeholder="描述你采取的具体行动..."
            autosize
            minRows={3}
            required
            {...form.getInputProps('action')}
          />

          <Textarea
            label="Result（结果）"
            placeholder="描述取得的成果和影响..."
            autosize
            minRows={3}
            required
            {...form.getInputProps('result')}
          />

          <Textarea
            label="Reflection（反思）"
            placeholder="你的收获和反思（可选）..."
            autosize
            minRows={2}
            {...form.getInputProps('reflection')}
          />

          <MultiSelect
            label="标签"
            placeholder="选择或输入标签"
            data={tagOptions}
            searchable
            {...form.getInputProps('tags')}
          />

          <Group justify="flex-end" mt="sm">
            <Button variant="subtle" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" leftSection={<IconCheck size={16} />}>
              {initialValues ? '保存修改' : '添加故事'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
};

/* ============================
   STAR 故事卡片组件
   ============================ */

interface StoryCardProps {
  story: InterviewStory;
  linkedQuestions: InterviewQuestion[];
  onEdit: (story: InterviewStory) => void;
  onDelete: (id: string) => void;
  onLinkToQuestion: (story: InterviewStory) => void;
}

const StoryCard: React.FC<StoryCardProps> = ({
  story,
  linkedQuestions,
  onEdit,
  onDelete,
  onLinkToQuestion,
}) => {
  const [deleteConfirmOpened, { open: openDeleteConfirm, close: closeDeleteConfirm }] = useDisclosure(false);

  return (
    <>
      <Card shadow="sm" padding="lg" radius="md" withBorder>
        <Group justify="space-between" mb="sm">
          <Group gap="sm">
            <IconStar size={20} color="var(--mantine-color-yellow-6)" />
            <Text fw={600} size="md">
              {story.title}
            </Text>
          </Group>
          <Menu shadow="md" width={200}>
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray">
                <IconDotsVertical size={16} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<IconEdit size={14} />}
                onClick={() => onEdit(story)}
              >
                编辑
              </Menu.Item>
              <Menu.Item
                leftSection={<IconLink size={14} />}
                onClick={() => onLinkToQuestion(story)}
              >
                关联到问题
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item
                leftSection={<IconTrash size={14} />}
                color="red"
                onClick={openDeleteConfirm}
              >
                删除
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>

        <Group gap="xs" mb="sm">
          <Badge color="violet" variant="light">
            {story.competency}
          </Badge>
          {story.tags?.map((tag) => (
            <Badge key={tag} color="gray" variant="outline" size="sm">
              {tag}
            </Badge>
          ))}
        </Group>

        <Accordion variant="separated" mb="sm">
          <Accordion.Item value="star">
            <Accordion.Control>
              <Text size="sm" fw={500}>
                STAR 详情
              </Text>
            </Accordion.Control>
            <Accordion.Panel>
              <Stack gap="xs">
                <Box>
                  <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                    S - 情境
                  </Text>
                  <Text size="sm">{story.situation}</Text>
                </Box>
                <Box>
                  <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                    T - 任务
                  </Text>
                  <Text size="sm">{story.task}</Text>
                </Box>
                <Box>
                  <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                    A - 行动
                  </Text>
                  <Text size="sm">{story.action}</Text>
                </Box>
                <Box>
                  <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                    R - 结果
                  </Text>
                  <Text size="sm">{story.result}</Text>
                </Box>
                {story.reflection && (
                  <Box>
                    <Text size="xs" fw={600} c="dimmed" tt="uppercase">
                      反思
                    </Text>
                    <Text size="sm" c="dimmed">
                      {story.reflection}
                    </Text>
                  </Box>
                )}
              </Stack>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>

        <Group justify="space-between">
          <Group gap="md">
            <Tooltip label="使用次数">
              <Group gap={4}>
                <IconClock size={14} color="var(--mantine-color-dimmed)" />
                <Text size="xs" c="dimmed">
                  {story.use_count || 0}次
                </Text>
              </Group>
            </Tooltip>
            {linkedQuestions.length > 0 && (
              <Tooltip label={`已关联 ${linkedQuestions.length} 个问题`}>
                <Group gap={4}>
                  <IconLink size={14} color="var(--mantine-color-blue-6)" />
                  <Text size="xs" c="blue">
                    {linkedQuestions.length}个问题
                  </Text>
                </Group>
              </Tooltip>
            )}
          </Group>
        </Group>
      </Card>

      {/* 删除确认弹窗 */}
      <Modal
        opened={deleteConfirmOpened}
        onClose={closeDeleteConfirm}
        title="确认删除"
        size="sm"
      >
        <Stack>
          <Text size="sm">
            确定要删除故事「{story.title}」吗？此操作不可撤销。
          </Text>
          <Group justify="flex-end">
            <Button variant="subtle" onClick={closeDeleteConfirm}>
              取消
            </Button>
            <Button
              color="red"
              onClick={() => {
                onDelete(story.id);
                closeDeleteConfirm();
              }}
            >
              删除
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
};

/* ============================
   问题表单组件
   ============================ */

interface JobOption {
  id: string;
  title: string;
  company: string;
  description?: string;
}

interface QuestionFormProps {
  opened: boolean;
  onClose: () => void;
  initialValues?: InterviewQuestion | null;
  jobListings: JobOption[];
  defaultJobListingId?: string;
  onSubmit: (values: Omit<InterviewQuestion, 'id' | 'created_at' | 'suggested_story_id' | 'user_answer' | 'ai_feedback'>) => void;
}

const QuestionForm: React.FC<QuestionFormProps> = ({
  opened,
  onClose,
  initialValues,
  jobListings,
  defaultJobListingId,
  onSubmit,
}) => {
  const form = useForm({
    initialValues: {
      question_text: '',
      question_type: 'behavioral' as 'behavioral' | 'technical' | 'situational',
      job_listing_id: '',
    },
    validate: {
      question_text: (value) => (value.trim().length > 0 ? null : '请输入面试问题'),
    },
  });

  // 职位下拉选项
  const jobOptions = useMemo(() => {
    return jobListings.map((j) => ({
      value: j.id,
      label: `${j.title} · ${j.company}`,
    }));
  }, [jobListings]);

  useEffect(() => {
    if (opened) {
      if (initialValues) {
        form.setValues({
          question_text: initialValues.question_text,
          question_type: initialValues.question_type,
          job_listing_id: initialValues.job_listing_id || '',
        });
      } else {
        // 新建时默认带入当前选中的职位
        form.setValues({
          question_text: '',
          question_type: 'behavioral',
          job_listing_id: defaultJobListingId || '',
        });
      }
    }
  }, [opened, initialValues, defaultJobListingId]);

  const handleSubmit = (values: typeof form.values) => {
    onSubmit({
      question_text: values.question_text.trim(),
      question_type: values.question_type,
      job_listing_id: values.job_listing_id || '',
    });
    onClose();
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={initialValues ? '编辑面试问题' : '添加面试问题'}
      size="md"
    >
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack gap="md">
          <Select
            label="关联职位"
            description="选择该问题对应的职位，留空表示通用问题"
            placeholder="通用问题（不关联职位）"
            data={jobOptions}
            value={form.values.job_listing_id || null}
            onChange={(value) => form.setFieldValue('job_listing_id', value || '')}
            searchable
            clearable
          />

          <Textarea
            label="面试问题"
            placeholder="请输入面试问题..."
            autosize
            minRows={3}
            required
            {...form.getInputProps('question_text')}
          />

          <Select
            label="问题类型"
            data={QUESTION_TYPE_OPTIONS}
            required
            {...form.getInputProps('question_type')}
          />

          <Group justify="flex-end" mt="sm">
            <Button variant="subtle" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" leftSection={<IconCheck size={16} />}>
              {initialValues ? '保存修改' : '添加问题'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
};

/* ============================
   问题卡片组件
   ============================ */

interface QuestionCardProps {
  question: InterviewQuestion;
  linkedStory: InterviewStory | undefined;
  jobTitle: string;
  company: string;
  jobDescription?: string;
  onEdit: (question: InterviewQuestion) => void;
  onDelete: (id: string) => void;
  onLinkStory: (question: InterviewQuestion) => void;
  onUnlinkStory: (questionId: string) => void;
}

const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  linkedStory,
  jobTitle,
  company,
  jobDescription,
  onEdit,
  onDelete,
  onLinkStory,
  onUnlinkStory,
}) => {
  const [deleteConfirmOpened, { open: openDeleteConfirm, close: closeDeleteConfirm }] = useDisclosure(false);
  const [chatOpened, { toggle: toggleChat, close: closeChat }] = useDisclosure(false);

  return (
    <>
      <Card shadow="sm" padding="lg" radius="md" withBorder>
        <Group justify="space-between" mb="sm">
          <Group gap="sm">
            <IconMessageQuestion size={20} color="var(--mantine-color-blue-6)" />
            <Badge
              color={QUESTION_TYPE_COLORS[question.question_type]}
              variant="light"
            >
              {QUESTION_TYPE_LABELS[question.question_type]}
            </Badge>
            {question.user_answer && (
              <Badge color="green" variant="light" size="sm">
                已回答
              </Badge>
            )}
            {question.ai_feedback && (
              <Badge color="violet" variant="light" size="sm">
                已点评
              </Badge>
            )}
          </Group>
          <Menu shadow="md" width={200}>
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray">
                <IconDotsVertical size={16} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item
                leftSection={<IconEdit size={14} />}
                onClick={() => onEdit(question)}
              >
                编辑
              </Menu.Item>
              {question.suggested_story_id ? (
                <Menu.Item
                  leftSection={<IconUnlink size={14} />}
                  onClick={() => onUnlinkStory(question.id)}
                >
                  取消关联
                </Menu.Item>
              ) : (
                <Menu.Item
                  leftSection={<IconLink size={14} />}
                  onClick={() => onLinkStory(question)}
                >
                  关联故事
                </Menu.Item>
              )}
              <Menu.Divider />
              <Menu.Item
                leftSection={<IconTrash size={14} />}
                color="red"
                onClick={openDeleteConfirm}
              >
                删除
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>

        <Text size="sm" mb="sm" style={{ whiteSpace: 'pre-wrap' }}>
          {question.question_text}
        </Text>

        {linkedStory && (
          <Paper p="xs" radius="sm" bg="blue.0" withBorder mb="sm">
            <Group gap="xs">
              <IconStar size={14} color="var(--mantine-color-yellow-6)" />
              <Text size="xs" fw={500} c="blue.8">
                关联故事：{linkedStory.title}
              </Text>
            </Group>
          </Paper>
        )}

        {/* AI 对话展开区 */}
        <Stack gap="xs">
          <Button
            variant="subtle"
            color="violet"
            size="xs"
            leftSection={<IconBrain size={14} />}
            onClick={toggleChat}
            fullWidth
            justify="flex-start"
          >
            {chatOpened ? '收起 AI 对话' : 'AI 对话（练习回答 / 获取点评）'}
          </Button>

          {chatOpened && (
            <ChatDialog
              jobTitle={jobTitle}
              company={company}
              jobDescription={jobDescription}
              question={question.question_text}
              questionId={question.id}
            />
          )}
        </Stack>
      </Card>

      {/* 删除确认弹窗 */}
      <Modal
        opened={deleteConfirmOpened}
        onClose={closeDeleteConfirm}
        title="确认删除"
        size="sm"
      >
        <Stack>
          <Text size="sm">
            确定要删除这个面试问题吗？此操作不可撤销。
          </Text>
          <Group justify="flex-end">
            <Button variant="subtle" onClick={closeDeleteConfirm}>
              取消
            </Button>
            <Button
              color="red"
              onClick={() => {
                onDelete(question.id);
                closeChat();
                closeDeleteConfirm();
              }}
            >
              删除
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
};

/* ============================
   关联故事弹窗组件
   ============================ */

interface LinkStoryModalProps {
  opened: boolean;
  onClose: () => void;
  targetQuestion: InterviewQuestion | null;
  targetStory: InterviewStory | null;
  stories: InterviewStory[];
  onConfirm: (storyId: string, questionId: string) => void;
}

const LinkStoryModal: React.FC<LinkStoryModalProps> = ({
  opened,
  onClose,
  targetQuestion,
  targetStory,
  stories,
  onConfirm,
}) => {
  const [selectedStoryId, setSelectedStoryId] = useState<string>('');

  useEffect(() => {
    if (opened) {
      setSelectedStoryId('');
    }
  }, [opened]);

  const storyOptions = useMemo(() => {
    return stories.map((s) => ({
      value: s.id,
      label: `${s.title} (${s.competency})`,
    }));
  }, [stories]);

  const handleConfirm = () => {
    if (targetQuestion && selectedStoryId) {
      onConfirm(selectedStoryId, targetQuestion.id);
      onClose();
    }
  };

  // 从故事关联到问题模式
  const isStoryToQuestionMode = !!targetStory;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={isStoryToQuestionMode ? '将故事关联到问题' : '为问题关联故事'}
      size="md"
    >
      <Stack gap="md">
        {isStoryToQuestionMode ? (
          <Alert color="blue" variant="light">
            <Text size="sm">
              故事：<strong>{targetStory?.title}</strong>（{targetStory?.competency}）
            </Text>
          </Alert>
        ) : targetQuestion ? (
          <Alert color="blue" variant="light">
            <Text size="sm">
              问题：{targetQuestion.question_text.substring(0, 60)}
              {targetQuestion.question_text.length > 60 ? '...' : ''}
            </Text>
          </Alert>
        ) : null}

        <Select
          label={isStoryToQuestionMode ? '选择要关联的面试问题' : '选择要关联的故事'}
          placeholder="请选择..."
          data={
            isStoryToQuestionMode
              ? [] // 实际中应有问题列表，此处简化
              : storyOptions
          }
          value={selectedStoryId}
          onChange={(value) => setSelectedStoryId(value || '')}
          searchable
        />

        <Group justify="flex-end">
          <Button variant="subtle" onClick={onClose}>
            取消
          </Button>
          <Button
            disabled={!selectedStoryId}
            onClick={handleConfirm}
            leftSection={<IconLink size={16} />}
          >
            确认关联
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};

/* ============================
   主页面组件
   ============================ */

const InterviewPrep: React.FC = () => {
  // Store
  const profile = useUserStore((s) => s.profile);
  const stories = useInterviewStore((s) => s.stories);
  const questions = useInterviewStore((s) => s.questions);
  const storyFilters = useInterviewStore((s) => s.storyFilters);
  const questionFilters = useInterviewStore((s) => s.questionFilters);
  const addStory = useInterviewStore((s) => s.addStory);
  const updateStory = useInterviewStore((s) => s.updateStory);
  const deleteStory = useInterviewStore((s) => s.deleteStory);
  const addQuestion = useInterviewStore((s) => s.addQuestion);
  const updateQuestion = useInterviewStore((s) => s.updateQuestion);
  const deleteQuestion = useInterviewStore((s) => s.deleteQuestion);
  const linkStoryToQuestion = useInterviewStore((s) => s.linkStoryToQuestion);
  const unlinkStoryFromQuestion = useInterviewStore((s) => s.unlinkStoryFromQuestion);
  const loadFromBackend = useInterviewStore((s) => s.loadFromBackend);
  const getCompetencies = useInterviewStore((s) => s.getCompetencies);
  const getAllTags = useInterviewStore((s) => s.getAllTags);
  const getFilteredStories = useInterviewStore((s) => s.getFilteredStories);
  const getFilteredQuestions = useInterviewStore((s) => s.getFilteredQuestions);
  const setStoryFilters = useInterviewStore((s) => s.setStoryFilters);
  const clearStoryFilters = useInterviewStore((s) => s.clearStoryFilters);
  const setQuestionFilters = useInterviewStore((s) => s.setQuestionFilters);
  const clearQuestionFilters = useInterviewStore((s) => s.clearQuestionFilters);

  // 本地状态
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string | null>('stories');

  // 故事表单
  const [storyFormOpened, { open: openStoryForm, close: closeStoryForm }] = useDisclosure(false);
  const [editingStory, setEditingStory] = useState<InterviewStory | null>(null);

  // 问题表单
  const [questionFormOpened, { open: openQuestionForm, close: closeQuestionForm }] = useDisclosure(false);
  const [editingQuestion, setEditingQuestion] = useState<InterviewQuestion | null>(null);

  // 关联弹窗
  const [linkModalOpened, { open: openLinkModal, close: closeLinkModal }] = useDisclosure(false);
  const [linkTargetStory, setLinkTargetStory] = useState<InterviewStory | null>(null);
  const [linkTargetQuestion, setLinkTargetQuestion] = useState<InterviewQuestion | null>(null);

  // AI 生成状态
  const [generatingStory, setGeneratingStory] = useState(false);
  const [generatingQuestions, setGeneratingQuestions] = useState(false);

  // 筛选搜索
  const [storySearchQuery, setStorySearchQuery] = useState('');
  const [questionSearchQuery, setQuestionSearchQuery] = useState('');

  // 职位列表与问题 Tab 两级视图
  // selectedJobScope: undefined = 第一级（职位卡片网格），null = 通用问题，string = 具体职位ID
  const [jobListings, setJobListings] = useState<JobOption[]>([]);
  const [selectedJobScope, setSelectedJobScope] = useState<string | null | undefined>(undefined);

  // 初始化加载
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        await loadFromBackend();
        // 加载职位列表用于问题关联
        if (window.electronAPI?.getJobListings) {
          try {
            const jobs = await window.electronAPI.getJobListings();
            const mapped: JobOption[] = (jobs || []).map((j: any) => ({
              id: String(j.id),
              title: j.title || '未知职位',
              company: j.company || '未知公司',
              description: j.description || j.requirements || '',
            }));
            setJobListings(mapped);
          } catch (err) {
            console.error('加载职位列表失败:', err);
          }
        }
      } catch (err) {
        console.error('加载面试数据失败:', err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [loadFromBackend]);

  // 计算属性
  const existingCompetencies = useMemo(() => getCompetencies(), [stories]);
  const existingTags = useMemo(() => getAllTags(), [stories]);
  const filteredStories = useMemo(() => getFilteredStories(), [stories, storyFilters]);
  const filteredQuestions = useMemo(() => getFilteredQuestions(), [questions, questionFilters]);

  // 搜索过滤后的列表
  const displayStories = useMemo(() => {
    if (!storySearchQuery.trim()) return filteredStories;
    const q = storySearchQuery.toLowerCase();
    return filteredStories.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.competency.toLowerCase().includes(q) ||
        s.situation.toLowerCase().includes(q) ||
        (s.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }, [filteredStories, storySearchQuery]);

  // 每个职位下的问题数统计（含通用问题）
  const questionCountByJob = useMemo(() => {
    const map = new Map<string, number>();
    questions.forEach((q) => {
      const key = q.job_listing_id || '__general__';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [questions]);

  const generalQuestionCount = questionCountByJob.get('__general__') || 0;

  // 当前选中的职位对象
  const selectedJob = useMemo<JobOption | null>(() => {
    if (!selectedJobScope) return null;
    return jobListings.find((j) => j.id === selectedJobScope) || null;
  }, [selectedJobScope, jobListings]);

  // 第二级显示的问题列表（按职位范围 + 类型 + 搜索过滤）
  const displayQuestions = useMemo(() => {
    // 1. 确定基础列表（按职位范围）
    let base: InterviewQuestion[];
    if (selectedJobScope === null) {
      // 通用问题：job_listing_id 为空
      base = questions.filter((q) => !q.job_listing_id);
    } else if (selectedJobScope) {
      // 具体职位：使用 store 过滤结果（已按 job_listing_id 过滤）
      base = filteredQuestions;
    } else {
      // 第一级（职位网格），不展示问题列表
      base = filteredQuestions;
    }

    // 2. 类型过滤（通用问题分支需要本地过滤；具体职位分支 store 已过滤，重复过滤无副作用）
    if (questionFilters.question_type) {
      base = base.filter((q) => q.question_type === questionFilters.question_type);
    }

    // 3. 搜索过滤
    if (questionSearchQuery.trim()) {
      const q = questionSearchQuery.toLowerCase();
      base = base.filter(
        (question) =>
          question.question_text.toLowerCase().includes(q) ||
          question.question_type.toLowerCase().includes(q)
      );
    }
    return base;
  }, [filteredQuestions, questionSearchQuery, selectedJobScope, questions, questionFilters.question_type]);

  // 获取问题关联的故事
  const getLinkedStoryForQuestion = useCallback(
    (question: InterviewQuestion): InterviewStory | undefined => {
      if (!question.suggested_story_id) return undefined;
      return stories.find((s) => s.id === question.suggested_story_id);
    },
    [stories]
  );

  // 获取故事关联的问题列表
  const getLinkedQuestionsForStory = useCallback(
    (story: InterviewStory): InterviewQuestion[] => {
      return questions.filter((q) => q.suggested_story_id === story.id);
    },
    [questions]
  );

  // ---- 故事操作 ----

  const handleAddStory = () => {
    setEditingStory(null);
    openStoryForm();
  };

  const handleEditStory = (story: InterviewStory) => {
    setEditingStory(story);
    openStoryForm();
  };

  const handleSubmitStory = (
    values: Omit<InterviewStory, 'id' | 'created_at' | 'use_count' | 'last_used_at'>
  ) => {
    if (editingStory) {
      updateStory(editingStory.id, values);
      notifications.show({
        title: '已更新',
        message: `故事「${values.title}」已更新`,
        color: 'green',
      });
    } else {
      addStory({ ...values, use_count: 0 });
      notifications.show({
        title: '已添加',
        message: `故事「${values.title}」已添加到故事库`,
        color: 'green',
      });
    }
  };

  const handleDeleteStory = (id: string) => {
    deleteStory(id);
    notifications.show({
      title: '已删除',
      message: '故事已删除',
      color: 'gray',
    });
  };

  // ---- 问题操作 ----

  const handleAddQuestion = () => {
    setEditingQuestion(null);
    openQuestionForm();
  };

  const handleEditQuestion = (question: InterviewQuestion) => {
    setEditingQuestion(question);
    openQuestionForm();
  };

  const handleSubmitQuestion = (
    values: Omit<InterviewQuestion, 'id' | 'created_at' | 'suggested_story_id' | 'user_answer' | 'ai_feedback'>
  ) => {
    if (editingQuestion) {
      updateQuestion(editingQuestion.id, values);
      notifications.show({
        title: '已更新',
        message: '面试问题已更新',
        color: 'green',
      });
    } else {
      addQuestion(values);
      notifications.show({
        title: '已添加',
        message: '面试问题已添加',
        color: 'green',
      });
    }
  };

  const handleDeleteQuestion = (id: string) => {
    deleteQuestion(id);
    notifications.show({
      title: '已删除',
      message: '面试问题已删除',
      color: 'gray',
    });
  };

  // ---- 关联操作 ----

  const handleLinkStoryToQuestion = (story: InterviewStory) => {
    setLinkTargetStory(story);
    setLinkTargetQuestion(null);
    openLinkModal();
  };

  const handleLinkQuestionToStory = (question: InterviewQuestion) => {
    setLinkTargetQuestion(question);
    setLinkTargetStory(null);
    openLinkModal();
  };

  const handleConfirmLink = (storyId: string, questionId: string) => {
    linkStoryToQuestion(storyId, questionId);
    notifications.show({
      title: '已关联',
      message: '故事已关联到面试问题',
      color: 'blue',
    });
  };

  const handleUnlinkStory = (questionId: string) => {
    unlinkStoryFromQuestion(questionId);
    notifications.show({
      title: '已取消关联',
      message: '已取消故事与问题的关联',
      color: 'gray',
    });
  };

  // ---- AI 生成操作 ----

  const handleGenerateStory = async () => {
    setGeneratingStory(true);
    try {
      // 调用 Electron IPC 进行 AI 生成
      if (window.electronAPI?.generateSTARStories) {
        const newStories = await window.electronAPI.generateSTARStories({
          resumeText: profile?.resumeText || '',
          profile,
          jobTitle: '目标岗位',
          company: '目标公司',
          count: 1,
        });
        if (Array.isArray(newStories) && newStories.length > 0) {
          newStories.forEach((s) => {
            addStory(s as Omit<InterviewStory, 'id' | 'created_at'>);
          });
          notifications.show({
            title: 'AI生成成功',
            message: `已生成 ${newStories.length} 个STAR故事`,
            color: 'green',
          });
        }
      } else {
        notifications.show({
          title: '功能暂不可用',
          message: 'AI生成功能需要配置API Key',
          color: 'yellow',
        });
      }
    } catch (err) {
      console.error('AI生成故事失败:', err);
      notifications.show({
        title: '生成失败',
        message: 'AI生成故事失败，请检查网络和API配置',
        color: 'red',
      });
    } finally {
      setGeneratingStory(false);
    }
  };

  const handleGenerateQuestions = async () => {
    setGeneratingQuestions(true);
    try {
      // 根据当前选中的职位范围确定真实数据
      let jobTitle = '通用岗位';
      let company = '目标公司';
      let jobDescription = '';
      let targetJobId = '';

      if (selectedJobScope) {
        const job = jobListings.find((j) => j.id === selectedJobScope);
        if (job) {
          jobTitle = job.title;
          company = job.company;
          jobDescription = job.description || '';
          targetJobId = job.id;
        }
      }

      if (window.electronAPI?.generateInterviewQuestions) {
        const newQuestions = await window.electronAPI.generateInterviewQuestions({
          jobTitle,
          company,
          jobDescription,
        });
        if (Array.isArray(newQuestions) && newQuestions.length > 0) {
          newQuestions.forEach((q) => {
            const item = q as Omit<InterviewQuestion, 'id' | 'created_at'>;
            addQuestion({
              ...item,
              job_listing_id: targetJobId,
            });
          });
          notifications.show({
            title: 'AI生成成功',
            message: `已针对「${jobTitle}」生成 ${newQuestions.length} 个面试问题`,
            color: 'green',
          });
        } else {
          notifications.show({
            title: '未生成问题',
            message: 'AI 未返回有效问题，请重试',
            color: 'yellow',
          });
        }
      } else {
        notifications.show({
          title: '功能暂不可用',
          message: 'AI生成功能需要配置API Key',
          color: 'yellow',
        });
      }
    } catch (err) {
      console.error('AI生成问题失败:', err);
      notifications.show({
        title: '生成失败',
        message: 'AI生成面试问题失败，请检查网络和API配置',
        color: 'red',
      });
    } finally {
      setGeneratingQuestions(false);
    }
  };

  // ---- 问题 Tab 两级视图导航 ----

  // 进入某职位的问题列表（jobId 为 null 表示通用问题）
  const handleSelectJob = (jobId: string | null) => {
    setSelectedJobScope(jobId);
    if (jobId) {
      // 通过 setQuestionFilters 按职位筛选（store 已支持 job_listing_id）
      setQuestionFilters({ job_listing_id: jobId, question_type: '' });
    } else {
      // 通用问题：清除职位过滤，使用本地过滤匹配 job_listing_id 为空的问题
      setQuestionFilters({ job_listing_id: '', question_type: '' });
    }
    setQuestionSearchQuery('');
  };

  // 返回职位卡片网格
  const handleBackToJobs = () => {
    setSelectedJobScope(undefined);
    clearQuestionFilters();
    setQuestionSearchQuery('');
  };

  // ---- 筛选操作 ----

  const handleStoryCompetencyFilter = (competency: string | null) => {
    if (competency) {
      setStoryFilters({ competency });
    } else {
      clearStoryFilters();
    }
  };

  const handleQuestionTypeFilter = (type: string | null) => {
    // 仅更新类型筛选，保留当前职位筛选（job_listing_id）
    setQuestionFilters({ question_type: type || '' });
  };

  // ---- 加载中 ----

  if (loading) {
    return (
      <Container size="lg" py="xl">
        <Center h={400}>
          <Stack align="center" gap="md">
            <Loader size="lg" />
            <Text c="dimmed">加载面试准备数据...</Text>
          </Stack>
        </Center>
      </Container>
    );
  }

  // ---- 主渲染 ----

  return (
    <Container size="lg" py="xl">
      <Stack gap="lg">
        {/* 页面标题 */}
        <Group justify="space-between">
          <div>
            <Title order={2} mb="xs">
              面试准备
            </Title>
            <Text c="dimmed">
              管理你的STAR故事库和面试问题，充分准备面试
            </Text>
          </div>
        </Group>

        {/* 统计概览 */}
        <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="md">
          <Paper p="md" radius="md" withBorder>
            <Group gap="sm">
              <IconStar size={24} color="var(--mantine-color-yellow-6)" />
              <div>
                <Text size="xl" fw={700}>
                  {stories.length}
                </Text>
                <Text size="xs" c="dimmed">
                  STAR故事
                </Text>
              </div>
            </Group>
          </Paper>
          <Paper p="md" radius="md" withBorder>
            <Group gap="sm">
              <IconQuestionMark size={24} color="var(--mantine-color-blue-6)" />
              <div>
                <Text size="xl" fw={700}>
                  {questions.length}
                </Text>
                <Text size="xs" c="dimmed">
                  面试问题
                </Text>
              </div>
            </Group>
          </Paper>
          <Paper p="md" radius="md" withBorder>
            <Group gap="sm">
              <IconBrain size={24} color="var(--mantine-color-violet-6)" />
              <div>
                <Text size="xl" fw={700}>
                  {existingCompetencies.length}
                </Text>
                <Text size="xs" c="dimmed">
                  能力维度
                </Text>
              </div>
            </Group>
          </Paper>
          <Paper p="md" radius="md" withBorder>
            <Group gap="sm">
              <IconTag size={24} color="var(--mantine-color-teal-6)" />
              <div>
                <Text size="xl" fw={700}>
                  {existingTags.length}
                </Text>
                <Text size="xs" c="dimmed">
                  标签
                </Text>
              </div>
            </Group>
          </Paper>
        </SimpleGrid>

        {/* 主内容 Tab */}
        <Tabs value={activeTab} onChange={setActiveTab}>
          <Tabs.List>
            <Tabs.Tab value="stories" leftSection={<IconBook size={16} />}>
              STAR故事库 ({stories.length})
            </Tabs.Tab>
            <Tabs.Tab value="questions" leftSection={<IconQuestionMark size={16} />}>
              面试问题 ({questions.length})
            </Tabs.Tab>
          </Tabs.List>

          {/* STAR 故事库 Tab */}
          <Tabs.Panel value="stories" pt="md">
            <Stack gap="md">
              {/* 操作栏 */}
              <Group justify="space-between">
                <Group>
                  <TextInput
                    placeholder="搜索故事..."
                    leftSection={<IconSearch size={16} />}
                    value={storySearchQuery}
                    onChange={(e) => setStorySearchQuery(e.currentTarget.value)}
                    w={260}
                  />
                  <Select
                    placeholder="按能力筛选"
                    data={existingCompetencies.map((c) => ({ value: c, label: c }))}
                    value={storyFilters.competency || null}
                    onChange={handleStoryCompetencyFilter}
                    clearable
                    leftSection={<IconFilter size={16} />}
                    w={200}
                  />
                </Group>
                <Group>
                  <Button
                    variant="light"
                    color="violet"
                    leftSection={<IconSparkles size={16} />}
                    onClick={handleGenerateStory}
                    loading={generatingStory}
                  >
                    AI生成故事
                  </Button>
                  <Button
                    leftSection={<IconPlus size={16} />}
                    onClick={handleAddStory}
                  >
                    添加故事
                  </Button>
                </Group>
              </Group>

              <Divider />

              {/* 故事列表 */}
              {displayStories.length === 0 ? (
                <Center py="xl">
                  <Stack align="center" gap="md">
                    <IconStar size={48} color="var(--mantine-color-dimmed)" stroke={1} />
                    <Text c="dimmed" size="lg">
                      {stories.length === 0 ? '还没有STAR故事' : '没有匹配的故事'}
                    </Text>
                    <Text c="dimmed" size="sm">
                      {stories.length === 0
                        ? '点击「添加故事」创建你的第一个STAR故事，或使用AI生成'
                        : '尝试调整筛选条件'}
                    </Text>
                    {stories.length === 0 && (
                      <Group>
                        <Button
                          variant="light"
                          leftSection={<IconSparkles size={16} />}
                          onClick={handleGenerateStory}
                          loading={generatingStory}
                        >
                          AI生成故事
                        </Button>
                        <Button
                          leftSection={<IconPlus size={16} />}
                          onClick={handleAddStory}
                        >
                          添加故事
                        </Button>
                      </Group>
                    )}
                  </Stack>
                </Center>
              ) : (
                <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
                  {displayStories.map((story) => (
                    <StoryCard
                      key={story.id}
                      story={story}
                      linkedQuestions={getLinkedQuestionsForStory(story)}
                      onEdit={handleEditStory}
                      onDelete={handleDeleteStory}
                      onLinkToQuestion={handleLinkStoryToQuestion}
                    />
                  ))}
                </SimpleGrid>
              )}
            </Stack>
          </Tabs.Panel>

          {/* 面试问题 Tab（两级视图） */}
          <Tabs.Panel value="questions" pt="md">
            <Stack gap="md">
              {selectedJobScope === undefined ? (
                /* ============ 第一级：职位卡片网格 ============ */
                <>
                  <Group justify="space-between">
                    <Box>
                      <Text fw={600} size="md">
                        选择职位查看面试问题
                      </Text>
                      <Text size="xs" c="dimmed">
                        点击职位卡片进入该职位的问题列表，或查看通用问题
                      </Text>
                    </Box>
                    <Button
                      leftSection={<IconPlus size={16} />}
                      onClick={handleAddQuestion}
                    >
                      添加问题
                    </Button>
                  </Group>

                  <Divider />

                  {jobListings.length === 0 && generalQuestionCount === 0 ? (
                    <Center py="xl">
                      <Stack align="center" gap="md">
                        <IconBriefcase size={48} color="var(--mantine-color-dimmed)" stroke={1} />
                        <Text c="dimmed" size="lg">
                          暂无职位与问题
                        </Text>
                        <Text c="dimmed" size="sm">
                          请先在「职位扫描」中导入职位，或直接添加通用面试问题
                        </Text>
                        <Group>
                          <Button
                            variant="light"
                            leftSection={<IconPlus size={16} />}
                            onClick={handleAddQuestion}
                          >
                            添加通用问题
                          </Button>
                        </Group>
                      </Stack>
                    </Center>
                  ) : (
                    <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
                      {/* 通用问题卡片 */}
                      <Card
                        shadow="sm"
                        padding="lg"
                        radius="md"
                        withBorder
                        style={{ cursor: 'pointer' }}
                        onClick={() => handleSelectJob(null)}
                        className="job-question-card"
                      >
                        <Group justify="space-between" mb="xs">
                          <IconQuestionMark size={22} color="var(--mantine-color-blue-6)" />
                          <Badge color="gray" variant="light">
                            {generalQuestionCount} 题
                          </Badge>
                        </Group>
                        <Text fw={600} size="md" mb={4}>
                          通用问题
                        </Text>
                        <Text size="xs" c="dimmed">
                          不关联具体职位的通用面试问题
                        </Text>
                      </Card>

                      {/* 各职位卡片 */}
                      {jobListings.map((job) => {
                        const count = questionCountByJob.get(job.id) || 0;
                        return (
                          <Card
                            key={job.id}
                            shadow="sm"
                            padding="lg"
                            radius="md"
                            withBorder
                            style={{ cursor: 'pointer' }}
                            onClick={() => handleSelectJob(job.id)}
                            className="job-question-card"
                          >
                            <Group justify="space-between" mb="xs">
                              <IconBriefcase size={22} color="var(--mantine-color-teal-6)" />
                              <Badge color="blue" variant="light">
                                {count} 题
                              </Badge>
                            </Group>
                            <Text fw={600} size="md" mb={4} lineClamp={1}>
                              {job.title}
                            </Text>
                            <Group gap={4}>
                              <IconBuilding size={14} color="var(--mantine-color-dimmed)" />
                              <Text size="xs" c="dimmed" lineClamp={1}>
                                {job.company}
                              </Text>
                            </Group>
                          </Card>
                        );
                      })}
                    </SimpleGrid>
                  )}
                </>
              ) : (
                /* ============ 第二级：职位问题列表 ============ */
                <>
                  {/* 顶部导航 */}
                  <Group justify="space-between">
                    <Group>
                      <Button
                        variant="subtle"
                        leftSection={<IconArrowLeft size={16} />}
                        onClick={handleBackToJobs}
                      >
                        返回职位列表
                      </Button>
                      <Divider orientation="vertical" />
                      <Group gap="xs">
                        {selectedJobScope ? (
                          <IconBriefcase size={20} color="var(--mantine-color-teal-6)" />
                        ) : (
                          <IconQuestionMark size={20} color="var(--mantine-color-blue-6)" />
                        )}
                        <Box>
                          <Text fw={600} size="md">
                            {selectedJobScope ? selectedJob?.title || '职位问题' : '通用问题'}
                          </Text>
                          {selectedJobScope ? (
                            <Text size="xs" c="dimmed">
                              {selectedJob?.company}
                            </Text>
                          ) : (
                            <Text size="xs" c="dimmed">
                              不关联具体职位
                            </Text>
                          )}
                        </Box>
                      </Group>
                    </Group>
                    <Group>
                      <Button
                        variant="light"
                        color="violet"
                        leftSection={<IconSparkles size={16} />}
                        onClick={handleGenerateQuestions}
                        loading={generatingQuestions}
                      >
                        AI生成针对该职位的问题
                      </Button>
                      <Button
                        leftSection={<IconPlus size={16} />}
                        onClick={handleAddQuestion}
                      >
                        添加问题
                      </Button>
                    </Group>
                  </Group>

                  <Divider />

                  {/* 筛选栏 */}
                  <Group>
                    <TextInput
                      placeholder="搜索问题..."
                      leftSection={<IconSearch size={16} />}
                      value={questionSearchQuery}
                      onChange={(e) => setQuestionSearchQuery(e.currentTarget.value)}
                      w={260}
                    />
                    <Select
                      placeholder="按类型筛选"
                      data={QUESTION_TYPE_OPTIONS}
                      value={questionFilters.question_type || null}
                      onChange={handleQuestionTypeFilter}
                      clearable
                      leftSection={<IconFilter size={16} />}
                      w={200}
                    />
                  </Group>

                  {/* 问题列表 */}
                  {displayQuestions.length === 0 ? (
                    <Center py="xl">
                      <Stack align="center" gap="md">
                        <IconQuestionMark
                          size={48}
                          color="var(--mantine-color-dimmed)"
                          stroke={1}
                        />
                        <Text c="dimmed" size="lg">
                          该职位下还没有面试问题
                        </Text>
                        <Text c="dimmed" size="sm">
                          点击「AI生成针对该职位的问题」一键生成，或手动添加
                        </Text>
                        <Group>
                          <Button
                            variant="light"
                            color="violet"
                            leftSection={<IconSparkles size={16} />}
                            onClick={handleGenerateQuestions}
                            loading={generatingQuestions}
                          >
                            AI生成问题
                          </Button>
                          <Button
                            leftSection={<IconPlus size={16} />}
                            onClick={handleAddQuestion}
                          >
                            添加问题
                          </Button>
                        </Group>
                      </Stack>
                    </Center>
                  ) : (
                    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
                      {displayQuestions.map((question) => (
                        <QuestionCard
                          key={question.id}
                          question={question}
                          linkedStory={getLinkedStoryForQuestion(question)}
                          jobTitle={
                            selectedJobScope ? selectedJob?.title || '目标岗位' : '通用岗位'
                          }
                          company={
                            selectedJobScope ? selectedJob?.company || '目标公司' : '通用'
                          }
                          jobDescription={selectedJobScope ? selectedJob?.description : undefined}
                          onEdit={handleEditQuestion}
                          onDelete={handleDeleteQuestion}
                          onLinkStory={handleLinkQuestionToStory}
                          onUnlinkStory={handleUnlinkStory}
                        />
                      ))}
                    </SimpleGrid>
                  )}
                </>
              )}
            </Stack>
          </Tabs.Panel>
        </Tabs>
      </Stack>

      {/* 故事表单弹窗 */}
      <StoryForm
        opened={storyFormOpened}
        onClose={closeStoryForm}
        initialValues={editingStory}
        onSubmit={handleSubmitStory}
        existingCompetencies={existingCompetencies}
        existingTags={existingTags}
      />

      {/* 问题表单弹窗 */}
      <QuestionForm
        opened={questionFormOpened}
        onClose={closeQuestionForm}
        initialValues={editingQuestion}
        jobListings={jobListings}
        defaultJobListingId={typeof selectedJobScope === 'string' ? selectedJobScope : ''}
        onSubmit={handleSubmitQuestion}
      />

      {/* 关联故事弹窗 */}
      <LinkStoryModal
        opened={linkModalOpened}
        onClose={closeLinkModal}
        targetStory={linkTargetStory}
        targetQuestion={linkTargetQuestion}
        stories={stories}
        onConfirm={handleConfirmLink}
      />
    </Container>
  );
};

export default InterviewPrep;
