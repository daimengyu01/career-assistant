import React, { useEffect, useState, useCallback } from 'react';
import {
  Container,
  Title,
  Text,
  Textarea,
  Button,
  Group,
  Stack,
  SimpleGrid,
  Paper,
  Select,
  Card,
  Badge,
  ActionIcon,
  Divider,
  Progress,
  Alert,
  Modal,
  ScrollArea,
  Skeleton,
  Tooltip,
  Tabs,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconTemplate,
  IconFileText,
  IconSparkles,
  IconEye,
  IconTrash,
  IconDownload,
  IconRefresh,
  IconAlertCircle,
  IconCheck,
  IconClock,
  IconTags,
  IconPencil,
  IconList,
  IconPlus,
  IconCopy,
} from '@tabler/icons-react';
import { useResumeStore } from '../../stores/useResumeStore';
import type { ResumeTemplate, GeneratedResume } from '../../services/ai/AIServiceAdapter';

/** 模板选择卡片 */
function TemplateCard({
  template,
  selected,
  onSelect,
}: {
  template: ResumeTemplate;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <Paper
      shadow={selected ? 'md' : 'xs'}
      p="md"
      radius="md"
      withBorder
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      style={{
        cursor: 'pointer',
        borderColor: selected ? 'var(--mantine-color-blue-6)' : undefined,
        borderWidth: selected ? 2 : 1,
        transition: 'border-color 0.2s, box-shadow 0.2s',
      }}
    >
      <Stack gap="xs">
        <Group justify="space-between">
          <Group gap="xs">
            <IconTemplate size={20} color={selected ? 'var(--mantine-color-blue-6)' : undefined} />
            <Text fw={600} size="sm">
              {template.name}
            </Text>
          </Group>
          {selected && (
            <Badge color="blue" size="sm" variant="light">
              已选择
            </Badge>
          )}
          {template.is_default && !selected && (
            <Badge color="gray" size="sm" variant="light">
              默认
            </Badge>
          )}
        </Group>
        {template.description && (
          <Text size="xs" c="dimmed" lineClamp={2}>
            {template.description}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}

/** 生成的简历卡片 */
function GeneratedResumeCard({
  resume,
  onPreview,
  onDelete,
  onExport,
}: {
  resume: GeneratedResume;
  onPreview: () => void;
  onDelete: () => void;
  onExport: (format: 'pdf' | 'html' | 'docx') => void;
}) {
  const [exportMenuOpened, setExportMenuOpened] = useState(false);

  return (
    <Paper shadow="xs" p="md" radius="md" withBorder>
      <Stack gap="sm">
        <Group justify="space-between">
          <Group gap="xs">
            <IconFileText size={18} />
            <Text fw={500} size="sm" lineClamp={1}>
              {resume.job_listing_id ? `针对职位 (${resume.job_listing_id.slice(0, 8)}...)` : '通用简历'}
            </Text>
          </Group>
          <Group gap={4}>
            <Tooltip label="预览">
              <ActionIcon variant="subtle" color="blue" size="sm" onClick={onPreview}>
                <IconEye size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="导出为 HTML">
              <ActionIcon variant="subtle" color="teal" size="sm" onClick={() => onExport('html')}>
                <IconDownload size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="删除">
              <ActionIcon variant="subtle" color="red" size="sm" onClick={onDelete}>
                <IconTrash size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Group>

        {resume.keywords_injected && resume.keywords_injected.length > 0 && (
          <Group gap={4} wrap="wrap">
            <IconTags size={14} color="var(--mantine-color-dimmed)" />
            {resume.keywords_injected.slice(0, 5).map((kw, i) => (
              <Badge key={i} size="xs" variant="outline" color="gray">
                {kw}
              </Badge>
            ))}
            {resume.keywords_injected.length > 5 && (
              <Badge size="xs" variant="outline" color="gray">
                +{resume.keywords_injected.length - 5}
              </Badge>
            )}
          </Group>
        )}

        <Group gap="xs">
          <IconClock size={12} color="var(--mantine-color-dimmed)" />
          <Text size="xs" c="dimmed">
            {new Date(resume.created_at).toLocaleString('zh-CN')}
          </Text>
        </Group>
      </Stack>
    </Paper>
  );
}

/** 简历预览 Modal */
function ResumePreviewModal({
  opened,
  onClose,
  htmlContent,
}: {
  opened: boolean;
  onClose: () => void;
  htmlContent: string;
}) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title="简历预览"
      size="lg"
      scrollAreaComponent={ScrollArea.Autosize}
    >
      <Paper withBorder p="md" radius="md" style={{ minHeight: 400 }}>
        {htmlContent ? (
          <div dangerouslySetInnerHTML={{ __html: htmlContent }} />
        ) : (
          <Text c="dimmed" ta="center" py="xl">
            暂无预览内容
          </Text>
        )}
      </Paper>
    </Modal>
  );
}

/* ================================================================
   主组件：ResumeGenerator
   ================================================================ */
const ResumeGenerator: React.FC = () => {
  const {
    templates,
    generatedResumes,
    baseResume,
    isGenerating,
    generationProgress,
    generationError,
    currentTemplate,
    currentResume,
    setBaseResume,
    generateResume,
    previewResume,
    loadFromBackend,
    setCurrentTemplate,
    deleteGeneratedResume,
    exportResume,
    getTemplateList,
    getDefaultTemplate,
  } = useResumeStore();

  const [jobDescription, setJobDescription] = useState('');
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewOpened, { open: openPreview, close: closePreview }] = useDisclosure(false);
  const [activeTab, setActiveTab] = useState<string | null>('edit');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deleteModalOpened, { open: openDeleteModal, close: closeDeleteModal }] = useDisclosure(false);

  /* ---------- 初始化 ---------- */
  useEffect(() => {
    loadFromBackend();
  }, [loadFromBackend]);

  /* ---------- 自动选中默认模板 ---------- */
  useEffect(() => {
    if (templates.length > 0 && !currentTemplate) {
      const defaultTpl = getDefaultTemplate();
      if (defaultTpl) {
        setCurrentTemplate(defaultTpl);
      }
    }
  }, [templates, currentTemplate, getDefaultTemplate, setCurrentTemplate]);

  /* ---------- 生成简历 ---------- */
  const handleGenerate = useCallback(async () => {
    if (!baseResume.trim()) {
      return;
    }

    try {
      await generateResume(
        '',           // jobListingId -- 当前无关联职位
        jobDescription,
        jobDescription
          ? jobDescription
              .split(/[,，、;\s]+/)
              .filter(Boolean)
          : [],
        currentTemplate?.id
      );
    } catch {
      // 错误已在 store 中记录
    }
  }, [baseResume, jobDescription, currentTemplate, generateResume]);

  /* ---------- 预览简历 ---------- */
  const handlePreview = useCallback(
    async (resumeId: string) => {
      try {
        const html = await previewResume(resumeId);
        setPreviewHtml(html);
        openPreview();
      } catch {
        // ignore
      }
    },
    [previewResume, openPreview]
  );

  /* ---------- 导出简历 ---------- */
  const handleExport = useCallback(
    async (resumeId: string, format: 'pdf' | 'html' | 'docx') => {
      try {
        const path = await exportResume(resumeId, format);
        // Electron 环境下可调用 shell.openPath；此处仅提示
        console.log('导出路径:', path);
      } catch {
        // ignore
      }
    },
    [exportResume]
  );

  /* ---------- 删除确认 ---------- */
  const confirmDelete = useCallback(
    (id: string) => {
      setDeleteConfirmId(id);
      openDeleteModal();
    },
    [openDeleteModal]
  );

  const handleConfirmDelete = useCallback(() => {
    if (deleteConfirmId) {
      deleteGeneratedResume(deleteConfirmId);
      setDeleteConfirmId(null);
      closeDeleteModal();
    }
  }, [deleteConfirmId, deleteGeneratedResume, closeDeleteModal]);

  /* ---------- 模板列表 ---------- */
  const templateList = getTemplateList();

  /* ---------- 渲染 ---------- */
  return (
    <Container size="lg" py="xl">
      <Stack gap="lg">
        {/* 标题区 */}
        <div>
          <Group gap="sm" mb={4}>
            <IconFileText size={28} />
            <Title order={2}>简历生成器</Title>
          </Group>
          <Text c="dimmed" size="sm">
            选择模板、编辑基础简历、注入关键词，一键生成针对目标职位的专业简历
          </Text>
        </div>

        {/* 主内容 Tab */}
        <Tabs value={activeTab} onChange={setActiveTab}>
          <Tabs.List>
            <Tabs.Tab value="edit" leftSection={<IconPencil size={16} />}>
              编辑 &amp; 生成
            </Tabs.Tab>
            <Tabs.Tab value="history" leftSection={<IconList size={16} />}>
              历史记录
              {generatedResumes.length > 0 && (
                <Badge size="xs" ml={4} variant="light" color="blue">
                  {generatedResumes.length}
                </Badge>
              )}
            </Tabs.Tab>
          </Tabs.List>

          {/* ===================== Tab: 编辑 & 生成 ===================== */}
          <Tabs.Panel value="edit" pt="lg">
            <Stack gap="lg">
              {/* 1. 模板选择区 */}
              <Card withBorder shadow="xs" radius="md" padding="lg">
                <Stack gap="md">
                  <Group justify="space-between">
                    <Group gap="xs">
                      <IconTemplate size={20} />
                      <Text fw={600}>选择简历模板</Text>
                    </Group>
                    <Badge variant="light" color="blue">
                      {templateList.length} 个模板可用
                    </Badge>
                  </Group>

                  {templateList.length === 0 ? (
                    <Paper p="xl" withBorder radius="md" bg="var(--mantine-color-gray-0)">
                      <Stack align="center" gap="xs">
                        <IconTemplate size={32} color="var(--mantine-color-dimmed)" />
                        <Text c="dimmed" size="sm">
                          暂无模板，请先在后台添加简历模板
                        </Text>
                      </Stack>
                    </Paper>
                  ) : (
                    <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="sm">
                      {templates.map((tpl) => (
                        <TemplateCard
                          key={tpl.id}
                          template={tpl}
                          selected={currentTemplate?.id === tpl.id}
                          onSelect={() => setCurrentTemplate(tpl)}
                        />
                      ))}
                    </SimpleGrid>
                  )}
                </Stack>
              </Card>

              {/* 2. 基础简历编辑 */}
              <Card withBorder shadow="xs" radius="md" padding="lg">
                <Stack gap="md">
                  <Group gap="xs">
                    <IconPencil size={20} />
                    <Text fw={600}>基础简历内容</Text>
                  </Group>
                  <Text size="xs" c="dimmed">
                    在此输入或粘贴您的基础简历内容。后续生成将基于此内容进行关键词注入和排版优化。
                  </Text>
                  <Textarea
                    placeholder="例如：&#10;姓名：张三&#10;专业：计算机科学与技术&#10;教育背景：...&#10;实习经历：...&#10;技能：..."
                    minRows={10}
                    maxRows={20}
                    autosize
                    value={baseResume}
                    onChange={(e) => setBaseResume(e.currentTarget.value)}
                    styles={{
                      input: {
                        fontFamily: 'monospace',
                        fontSize: 13,
                        lineHeight: 1.6,
                      },
                    }}
                  />
                  {baseResume.trim() && (
                    <Group gap="xs">
                      <IconCheck size={14} color="var(--mantine-color-green-6)" />
                      <Text size="xs" c="green">
                        已输入 {baseResume.length} 字符
                      </Text>
                    </Group>
                  )}
                </Stack>
              </Card>

              {/* 3. JD 关键词注入 */}
              <Card withBorder shadow="xs" radius="md" padding="lg">
                <Stack gap="md">
                  <Group gap="xs">
                    <IconSparkles size={20} />
                    <Text fw={600}>JD 关键词注入</Text>
                  </Group>
                  <Text size="xs" c="dimmed">
                    输入目标职位的职位描述 (JD)，系统将提取关键技能和要求，自动注入简历中以提高匹配度。
                  </Text>
                  <Textarea
                    placeholder="粘贴目标职位的 JD 描述，例如：&#10;职位要求：&#10;- 熟悉 React、TypeScript&#10;- 有前端开发经验 2 年以上&#10;- 了解 Node.js 和数据库..."
                    minRows={6}
                    maxRows={12}
                    autosize
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.currentTarget.value)}
                  />
                  {jobDescription.trim() && (
                    <Group gap="xs">
                      <IconTags size={14} color="var(--mantine-color-blue-6)" />
                      <Text size="xs" c="blue">
                        已输入 {jobDescription.split(/[,，、;\s]+/).filter(Boolean).length} 个关键词片段
                      </Text>
                    </Group>
                  )}
                </Stack>
              </Card>

              {/* 生成进度 & 错误 */}
              {isGenerating && (
                <Stack gap="xs">
                  <Group gap="xs">
                    <IconRefresh size={16} className="spin" />
                    <Text size="sm" fw={500}>
                      正在生成简历...
                    </Text>
                    <Badge variant="light" color="blue">
                      {generationProgress}%
                    </Badge>
                  </Group>
                  <Progress value={generationProgress} animated radius="xl" />
                </Stack>
              )}

              {generationError && (
                <Alert
                  icon={<IconAlertCircle size={16} />}
                  title="生成失败"
                  color="red"
                  variant="light"
                  withCloseButton
                >
                  {generationError}
                </Alert>
              )}

              {/* 操作按钮 */}
              <Group justify="flex-end" gap="sm">
                <Button
                  variant="default"
                  leftSection={<IconRefresh size={16} />}
                  onClick={() => loadFromBackend()}
                  disabled={isGenerating}
                >
                  刷新数据
                </Button>
                <Button
                  leftSection={<IconSparkles size={16} />}
                  onClick={handleGenerate}
                  disabled={!baseResume.trim() || isGenerating}
                  loading={isGenerating}
                >
                  生成简历
                </Button>
              </Group>
            </Stack>
          </Tabs.Panel>

          {/* ===================== Tab: 历史记录 ===================== */}
          <Tabs.Panel value="history" pt="lg">
            <Stack gap="md">
              <Group justify="space-between">
                <Group gap="xs">
                  <IconList size={20} />
                  <Text fw={600}>已生成简历</Text>
                </Group>
                <Badge variant="light" color="gray">
                  共 {generatedResumes.length} 份
                </Badge>
              </Group>

              {generatedResumes.length === 0 ? (
                <Paper p="xl" withBorder radius="md" bg="var(--mantine-color-gray-0)">
                  <Stack align="center" gap="xs">
                    <IconFileText size={32} color="var(--mantine-color-dimmed)" />
                    <Text c="dimmed" size="sm">
                      暂无已生成的简历
                    </Text>
                    <Button
                      variant="light"
                      size="xs"
                      leftSection={<IconPlus size={14} />}
                      onClick={() => setActiveTab('edit')}
                    >
                      去生成
                    </Button>
                  </Stack>
                </Paper>
              ) : (
                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                  {generatedResumes.map((resume) => (
                    <GeneratedResumeCard
                      key={resume.id}
                      resume={resume}
                      onPreview={() => handlePreview(resume.id)}
                      onDelete={() => confirmDelete(resume.id)}
                      onExport={(fmt) => handleExport(resume.id, fmt)}
                    />
                  ))}
                </SimpleGrid>
              )}
            </Stack>
          </Tabs.Panel>
        </Tabs>
      </Stack>

      {/* 简历预览 Modal */}
      <ResumePreviewModal
        opened={previewOpened}
        onClose={closePreview}
        htmlContent={previewHtml}
      />

      {/* 删除确认 Modal */}
      <Modal
        opened={deleteModalOpened}
        onClose={closeDeleteModal}
        title="确认删除"
        size="sm"
        centered
      >
        <Stack gap="md">
          <Text size="sm">确定要删除这份已生成的简历吗？此操作无法撤销。</Text>
          <Group justify="flex-end" gap="sm">
            <Button variant="default" onClick={closeDeleteModal}>
              取消
            </Button>
            <Button color="red" onClick={handleConfirmDelete}>
              确认删除
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Container>
  );
};

export default ResumeGenerator;
