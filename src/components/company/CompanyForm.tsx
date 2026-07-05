import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import {
  Container, Title, Text, Stack, Button, Group, TextInput, Select,
  Textarea, NumberInput, Card, Alert, Grid, Badge, Anchor,
  Paper, ThemeIcon,
} from '@mantine/core';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  IconArrowLeft, IconPlus, IconSparkles, IconExternalLink, IconCheck,
  IconBrain, IconChevronDown, IconChevronUp,
} from '@tabler/icons-react';
import { useCompanyStore } from '../../stores/useCompanyStore';
import type { Company } from '../../types/company';
import { INDUSTRIES, SCALES, FUNDING_STAGES } from '../../constants/company';
import AIActivityLog from '../common/AIActivityLog';
import type { AILogEntry } from '../common/AIActivityLog';
import { createLogEntry } from '../common/AIActivityLog';

type FormState = {
  name: string;
  industry: string;
  scale: string;
  fundingStage: string;
  location: { city: string; district: string };
  stabilityScore: number;
  promotionClarity: number;
  tags: string;
  description: string;
  url: string;
};

export default function CompanyForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(id);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<any>(null);
  const [logs, setLogs] = useState<AILogEntry[]>([]);
  const [showLogs, setShowLogs] = useState(false);

  const [form, setForm] = useState<FormState>({
    name: '', industry: '', scale: 'startup', fundingStage: '',
    location: { city: '', district: '' }, stabilityScore: 70, promotionClarity: 70,
    tags: '', description: '', url: '',
  });

  const addLog = (entry: AILogEntry) => setLogs(prev => [...prev, entry]);

  useEffect(() => {
    if (isEdit && id) {
      window.electronAPI?.getCompany?.(id).then((c) => {
        if (c) {
          const co = c as Company;
          setForm({
            name: co.name, industry: co.industry, scale: co.scale,
            fundingStage: co.fundingStage || '', location: { city: co.location.city, district: co.location.district || '' },
            stabilityScore: co.stabilityScore, promotionClarity: co.promotionClarity,
            tags: (co.tags || []).join(', '), description: co.description || '',
            url: co.url || '',
          });
        }
      });
    } else {
      // 新建模式：支持从 URL ?name= 预填公司名（如职业路径中的"加入企业库"）
      const nameFromUrl = searchParams.get('name');
      if (nameFromUrl) {
        setForm((prev) => ({ ...prev, name: nameFromUrl }));
      }
    }
  }, [id, searchParams]);

  const handleAiAnalyze = async () => {
    if (!form.name.trim()) { setError('请先输入公司名称'); return; }
    setAnalyzing(true); setError(null); setAiResult(null); setLogs([]);

    addLog(createLogEntry('ai_call', `AI 分析公司: ${form.name}`, { toolName: 'ai:analyzeCompany', prompt: form.name }));

    try {
      const result = await window.electronAPI.analyzeCompany(form.name.trim());
      const d = result as any;
      setAiResult(d);

      addLog(createLogEntry('ai_response', 'AI 返回分析结果', { response: JSON.stringify(d, null, 2).slice(0, 800) }));

      const matchedIndustry = INDUSTRIES.includes(d.industry) ? d.industry : (d.industry ? '其他' : '');
      const scaleMap: Record<string, Company['scale']> = { startup: 'startup', medium: 'medium', large: 'large' };

      setForm(prev => ({
        ...prev,
        name: d.name || prev.name,
        industry: matchedIndustry || prev.industry,
        scale: scaleMap[d.scale] || prev.scale,
        fundingStage: d.fundingStage || prev.fundingStage,
        location: { city: d.city || prev.location.city, district: d.district || prev.location.district },
        stabilityScore: typeof d.stabilityScore === 'number' ? d.stabilityScore : prev.stabilityScore,
        promotionClarity: typeof d.promotionClarity === 'number' ? d.promotionClarity : prev.promotionClarity,
        tags: Array.isArray(d.tags) ? d.tags.join(', ') : prev.tags,
        description: d.description || prev.description,
        url: d.url || prev.url,
      }));

      addLog(createLogEntry('success', 'AI 分析完成，已自动填充表单'));
    } catch (err: any) {
      setError('AI 分析失败：' + (err.message || err));
      addLog(createLogEntry('error', `分析失败：${err.message || err}`));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault(); setLoading(true); setError(null);
    try {
      if (!form.name.trim()) { setError('请输入公司名称'); return; }
      if (!form.industry) { setError('请选择行业'); return; }
      if (!form.location.city.trim()) { setError('请输入城市'); return; }

      const company: Company = {
        id: isEdit ? id! : `company-${Date.now()}`,
        name: form.name, industry: form.industry,
        scale: form.scale as Company['scale'],
        fundingStage: form.fundingStage || undefined,
        location: form.location,
        stabilityScore: form.stabilityScore, promotionClarity: form.promotionClarity,
        tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        description: form.description || undefined,
        source: aiResult ? 'ai_analysis' : 'manual',
        createdAt: new Date().toISOString(),
        url: form.url || undefined,
        aiAnalysis: aiResult ? {
          strengths: aiResult.strengths || [],
          weaknesses: aiResult.weaknesses || [],
          culture_fit: aiResult.culture_fit || 0,
          growth_potential: aiResult.growth_potential || 0,
          recommendations: aiResult.recommendations || [],
          size: aiResult.size || '',
          analyzedAt: new Date().toISOString(),
        } : undefined,
      };

      if (isEdit) {
        await useCompanyStore.getState().updateCompany(id!, company);
      } else {
        await useCompanyStore.getState().addCompany(company);
      }
      navigate('/companies');
    } catch (err) {
      setError('保存失败：' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const set = (field: string, value: unknown) => setForm(p => ({ ...p, [field]: value }));
  const setLoc = (field: string, value: string) => setForm(p => ({ ...p, location: { ...p.location, [field]: value } }));

  return (
    <Container size="md" py="xl">
      <Group justify="space-between" mb="xl">
        <div>
          <Title order={2}>{isEdit ? '编辑公司' : '添加公司'}</Title>
          <Text c="dimmed">输入公司名称，AI 自动搜索公司信息、官网、评分等</Text>
        </div>
        <Button variant="default" leftSection={<IconArrowLeft size={16} />} onClick={() => navigate('/companies')}>返回</Button>
      </Group>

      {error && <Alert color="red" mb="lg" title="错误">{error}</Alert>}

      <form onSubmit={handleSubmit}>
        <Stack gap="lg">
          {/* AI 分析区 */}
          <Card withBorder shadow="sm" radius="md" padding="lg">
            <Group gap="sm" mb="sm">
              <ThemeIcon size={36} radius="md" color="violet" variant="light"><IconBrain size={18} /></ThemeIcon>
              <div>
                <Text fw={600}>AI 自动搜索公司信息</Text>
                <Text size="xs" c="dimmed">输入公司名称，AI 会自动查找公司官网、行业、规模、评分等信息并填充表单</Text>
              </div>
            </Group>
            <Group gap="md" align="flex-end">
              <TextInput
                label="公司名称"
                placeholder="例如：字节跳动、华为、腾讯"
                value={form.name}
                onChange={e => set('name', e.currentTarget.value)}
                style={{ flex: 1 }}
                required
              />
              <Button
                leftSection={<IconSparkles size={16} />}
                loading={analyzing}
                onClick={handleAiAnalyze}
                disabled={!form.name.trim()}
                gradient={{ from: 'violet', to: 'blue' }}
                variant="gradient"
              >
                AI 搜索分析
              </Button>
            </Group>

            {/* AI 分析结果预览 */}
            {aiResult && (
              <Paper p="md" mt="md" radius="md" style={{ background: 'var(--mantine-color-violet-0)' }}>
                <Stack gap="sm">
                  <Group justify="space-between">
                    <Group gap="xs">
                      <IconCheck size={16} color="green" />
                      <Text fw={600} size="sm">AI 分析结果</Text>
                    </Group>
                    {aiResult.url && (
                      <Anchor href={aiResult.url} target="_blank" size="sm">
                        <Group gap={4}><IconExternalLink size={14} /><Text size="sm">公司官网</Text></Group>
                      </Anchor>
                    )}
                  </Group>
                  <Group gap="xs" wrap="wrap">
                    {aiResult.industry && <Badge variant="light" color="blue">{aiResult.industry}</Badge>}
                    {aiResult.size && <Badge variant="light" color="cyan">{aiResult.size}</Badge>}
                    {aiResult.city && <Badge variant="light" color="grape">{aiResult.city}</Badge>}
                    {aiResult.fundingStage && <Badge variant="light" color="orange">{aiResult.fundingStage}</Badge>}
                  </Group>
                  {aiResult.strengths && aiResult.strengths.length > 0 && (
                    <div>
                      <Text size="xs" fw={600} c="green">优势：</Text>
                      {aiResult.strengths.map((s: string, i: number) => <Text key={i} size="xs">✅ {s}</Text>)}
                    </div>
                  )}
                  {aiResult.weaknesses && aiResult.weaknesses.length > 0 && (
                    <div>
                      <Text size="xs" fw={600} c="red">劣势：</Text>
                      {aiResult.weaknesses.map((w: string, i: number) => <Text key={i} size="xs">⚠️ {w}</Text>)}
                    </div>
                  )}
                  {aiResult.recommendations && aiResult.recommendations.length > 0 && (
                    <div>
                      <Text size="xs" fw={600} c="blue">建议：</Text>
                      {aiResult.recommendations.map((r: string, i: number) => <Text key={i} size="xs">💡 {r}</Text>)}
                    </div>
                  )}
                </Stack>
              </Paper>
            )}

            {/* AI 活动日志 */}
            {logs.length > 0 && (
              <Group gap="xs" mt="sm" style={{ cursor: 'pointer' }} onClick={() => setShowLogs(!showLogs)}>
                {showLogs ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
                <Text size="xs" c="dimmed">AI 活动日志 ({logs.length})</Text>
              </Group>
            )}
            {showLogs && <AIActivityLog logs={logs} maxHeight={200} />}
          </Card>

          {/* 基本信息 */}
          <Card withBorder shadow="sm" radius="md" padding="lg">
            <Title order={4} mb="md">基本信息</Title>
            <Grid>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="公司名称" value={form.name} onChange={e => set('name', e.currentTarget.value)} required />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <Select label="所属行业" data={INDUSTRIES} searchable value={form.industry} onChange={v => set('industry', v || '')} required />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <Select label="公司规模" data={SCALES} value={form.scale} onChange={v => set('scale', v || 'startup')} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <Select label="融资阶段" data={FUNDING_STAGES} clearable value={form.fundingStage} onChange={v => set('fundingStage', v || '')} />
              </Grid.Col>
              <Grid.Col span={12}>
                <TextInput
                  label="公司官网 / 来源链接"
                  placeholder="https://www.example.com"
                  value={form.url}
                  onChange={e => set('url', e.currentTarget.value)}
                  leftSection={<IconExternalLink size={14} />}
                />
              </Grid.Col>
            </Grid>
          </Card>

          {/* 地理位置 */}
          <Card withBorder shadow="sm" radius="md" padding="lg">
            <Title order={4} mb="md">地理位置</Title>
            <Grid>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="城市" placeholder="例如：北京" value={form.location.city} onChange={e => setLoc('city', e.currentTarget.value)} required />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <TextInput label="区域（选填）" placeholder="例如：海淀区" value={form.location.district} onChange={e => setLoc('district', e.currentTarget.value)} />
              </Grid.Col>
            </Grid>
          </Card>

          {/* 评估指标 */}
          <Card withBorder shadow="sm" radius="md" padding="lg">
            <Title order={4} mb="md">评估指标</Title>
            <Grid>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <NumberInput label="稳定性评分 (0-100)" min={0} max={100} value={form.stabilityScore} onChange={v => set('stabilityScore', Number(v) || 0)} />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 6 }}>
                <NumberInput label="晋升清晰度 (0-100)" min={0} max={100} value={form.promotionClarity} onChange={v => set('promotionClarity', Number(v) || 0)} />
              </Grid.Col>
            </Grid>
          </Card>

          {/* 其他信息 */}
          <Card withBorder shadow="sm" radius="md" padding="lg">
            <Title order={4} mb="md">其他信息</Title>
            <Stack gap="md">
              <TextInput label="标签" placeholder="用逗号分隔，例如：大厂, 稳定, 高薪" value={form.tags} onChange={e => set('tags', e.currentTarget.value)} />
              <Textarea label="公司简介" placeholder="简要描述公司业务、文化等..." minRows={3} value={form.description} onChange={e => set('description', e.currentTarget.value)} />
            </Stack>
          </Card>

          <Group justify="flex-end">
            <Button variant="default" onClick={() => navigate('/companies')}>取消</Button>
            <Button type="submit" leftSection={<IconPlus size={16} />} loading={loading}>保存公司</Button>
          </Group>
        </Stack>
      </form>
    </Container>
  );
}
