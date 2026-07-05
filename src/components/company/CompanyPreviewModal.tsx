import { useState, useEffect } from 'react';
import {
  Modal,
  Stack,
  Group,
  Text,
  Button,
  Badge,
  Anchor,
  Alert,
  Paper,
  ThemeIcon,
  Loader,
  Divider,
} from '@mantine/core';
import { IconBrain, IconExternalLink, IconCheck } from '@tabler/icons-react';
import { useCompanyStore } from '../../stores/useCompanyStore';
import type { Company } from '../../types/company';
import { INDUSTRIES } from '../../constants/company';
import AIActivityLog from '../common/AIActivityLog';
import type { AILogEntry } from '../common/AIActivityLog';
import { createLogEntry } from '../common/AIActivityLog';

interface PreviewJobData {
  id?: string;
  company?: string;
  url?: string;
  source_url?: string;
}

interface CompanyPreviewModalProps {
  opened: boolean;
  onClose: () => void;
  job: PreviewJobData | null;
  onSaved: (id: string) => void;
}

/**
 * AI 识别公司预览弹窗：
 * 接收一个职位信息，调用 aiAnalyzeAndPreviewCompany 进行 AI 识别与分析，
 * 在弹窗中预览分析结果，确认后保存为公司并触发 onSaved 回调（通常用于跳转公司详情）。
 */
export default function CompanyPreviewModal({ opened, onClose, job, onSaved }: CompanyPreviewModalProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Record<string, any> | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [logs, setLogs] = useState<AILogEntry[]>([]);

  useEffect(() => {
    if (!opened || !job?.company) {
      setAnalyzing(false);
      setSaving(false);
      setError(null);
      setAnalysis(null);
      setSourceUrl('');
      setLogs([]);
      return;
    }

    let cancelled = false;
    const companyName = job.company;
    const initialUrl = job.source_url || job.url || '';

    const run = async () => {
      setAnalyzing(true);
      setError(null);
      setAnalysis(null);
      setLogs([]);
      setSourceUrl(initialUrl);
      setLogs([
        createLogEntry('ai_call', `AI 识别并分析公司：${companyName}`, {
          toolName: 'ai:analyzeAndPreview',
          prompt: companyName,
        }),
      ]);

      try {
        const result = (await window.electronAPI.aiAnalyzeAndPreviewCompany(
          companyName,
          initialUrl || undefined,
        )) as {
          success: boolean;
          analysis: Record<string, unknown>;
          workflowLog: Array<{ step: string; detail: string; timestamp: string }>;
          sourceUrl: string;
        };
        if (cancelled) return;
        if (!result?.success) throw new Error('AI 分析未返回成功结果');

        setAnalysis(result.analysis as Record<string, any>);
        setSourceUrl(result.sourceUrl || initialUrl);
        setLogs((prev) => [
          ...prev,
          createLogEntry('ai_response', 'AI 返回分析结果', {
            response: JSON.stringify(result.analysis, null, 2).slice(0, 800),
          }),
        ]);
        setLogs((prev) => [...prev, createLogEntry('success', 'AI 分析完成')]);
      } catch (err) {
        if (cancelled) return;
        const msg = (err as Error).message || String(err);
        setError('AI 分析失败：' + msg);
        setLogs((prev) => [...prev, createLogEntry('error', `分析失败：${msg}`)]);
      } finally {
        if (!cancelled) setAnalyzing(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [opened, job]);

  const handleSave = async () => {
    if (!analysis) return;
    setSaving(true);
    setError(null);
    try {
      const a = analysis as any;
      const matchedIndustry = INDUSTRIES.includes(a.industry) ? a.industry : a.industry ? '其他' : '其他';
      const scaleMap: Record<string, Company['scale']> = {
        startup: 'startup',
        medium: 'medium',
        large: 'large',
      };

      const company: Company = {
        id: `company-${Date.now()}`,
        name: a.name || job?.company || '未命名公司',
        industry: matchedIndustry,
        scale: scaleMap[a.scale] || 'startup',
        fundingStage: a.fundingStage || undefined,
        location: { city: a.city || '', district: a.district || undefined },
        stabilityScore: typeof a.stabilityScore === 'number' ? a.stabilityScore : 70,
        promotionClarity: typeof a.promotionClarity === 'number' ? a.promotionClarity : 70,
        tags: Array.isArray(a.tags) ? a.tags : [],
        description: a.description || undefined,
        source: 'ai_analysis',
        createdAt: new Date().toISOString(),
        url: a.url || sourceUrl || undefined,
        aiAnalysis: {
          strengths: a.strengths || [],
          weaknesses: a.weaknesses || [],
          culture_fit: a.culture_fit || 0,
          growth_potential: a.growth_potential || 0,
          recommendations: a.recommendations || [],
          size: a.size || '',
          analyzedAt: new Date().toISOString(),
        },
      };

      await useCompanyStore.getState().addCompany(company);

      // 如果有关联的职位 id，建立职位-公司关联
      if (job?.id) {
        try {
          await window.electronAPI.linkToJob(job.id, company.id);
        } catch {
          /* 关联失败不阻断主流程 */
        }
      }

      onSaved(company.id);
    } catch (err) {
      setError('保存失败：' + (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const a = analysis as any;

  return (
    <Modal opened={opened} onClose={onClose} title="AI 识别并预览公司" size="lg" centered>
      <Stack gap="md">
        {job?.company && (
          <Group gap="xs">
            <ThemeIcon size={32} radius="md" color="violet" variant="light">
              <IconBrain size={16} />
            </ThemeIcon>
            <div>
              <Text fw={600} size="sm">
                {job.company}
              </Text>
              <Text size="xs" c="dimmed">
                基于职位信息 AI 识别公司并生成评估预览
              </Text>
            </div>
          </Group>
        )}

        {error && (
          <Alert color="red" title="错误">
            {error}
          </Alert>
        )}

        {analyzing && (
          <Group gap="xs">
            <Loader size="sm" />
            <Text size="sm" c="dimmed">
              AI 正在识别并分析公司信息...
            </Text>
          </Group>
        )}

        {analysis && (
          <Paper p="md" radius="md" style={{ background: 'var(--mantine-color-violet-0)' }}>
            <Stack gap="sm">
              <Group justify="space-between">
                <Group gap="xs">
                  <IconCheck size={16} color="green" />
                  <Text fw={600} size="sm">
                    AI 分析结果预览
                  </Text>
                </Group>
                {(a.url || sourceUrl) && (
                  <Anchor href={a.url || sourceUrl} target="_blank" size="sm">
                    <Group gap={4}>
                      <IconExternalLink size={14} />
                      <Text size="sm">公司官网</Text>
                    </Group>
                  </Anchor>
                )}
              </Group>

              <Group gap="xs" wrap="wrap">
                {a.name && (
                  <Badge variant="light" color="violet">
                    {a.name}
                  </Badge>
                )}
                {a.industry && (
                  <Badge variant="light" color="blue">
                    {a.industry}
                  </Badge>
                )}
                {a.size && (
                  <Badge variant="light" color="cyan">
                    {a.size}
                  </Badge>
                )}
                {a.city && (
                  <Badge variant="light" color="grape">
                    {a.city}
                  </Badge>
                )}
                {a.fundingStage && (
                  <Badge variant="light" color="orange">
                    {a.fundingStage}
                  </Badge>
                )}
              </Group>

              {a.description && (
                <Text size="xs" c="dimmed">
                  {a.description}
                </Text>
              )}

              {Array.isArray(a.strengths) && a.strengths.length > 0 && (
                <div>
                  <Text size="xs" fw={600} c="green">
                    优势：
                  </Text>
                  {a.strengths.map((s: string, i: number) => (
                    <Text key={i} size="xs">
                      ✅ {s}
                    </Text>
                  ))}
                </div>
              )}

              {Array.isArray(a.weaknesses) && a.weaknesses.length > 0 && (
                <div>
                  <Text size="xs" fw={600} c="red">
                    劣势：
                  </Text>
                  {a.weaknesses.map((w: string, i: number) => (
                    <Text key={i} size="xs">
                      ⚠️ {w}
                    </Text>
                  ))}
                </div>
              )}

              {Array.isArray(a.recommendations) && a.recommendations.length > 0 && (
                <div>
                  <Text size="xs" fw={600} c="blue">
                    建议：
                  </Text>
                  {a.recommendations.map((r: string, i: number) => (
                    <Text key={i} size="xs">
                      💡 {r}
                    </Text>
                  ))}
                </div>
              )}
            </Stack>
          </Paper>
        )}

        {logs.length > 0 && (
          <div>
            <Divider mb="sm" />
            <AIActivityLog logs={logs} maxHeight={180} />
          </div>
        )}

        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={onClose}>
            取消
          </Button>
          <Button
            leftSection={<IconCheck size={16} />}
            loading={saving}
            disabled={!analysis || analyzing}
            onClick={handleSave}
          >
            保存为公司并查看详情
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
