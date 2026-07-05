import { useState, useEffect, useRef } from 'react';
import {
  Container, Title, Text, Stack, Button, Group, Card, Badge, Grid,
  NumberInput, Textarea, Alert, Tabs, Rating, Divider, Progress,
  Anchor, Paper, ThemeIcon, SimpleGrid,
} from '@mantine/core';
import { useNavigate, useParams } from 'react-router-dom';
import {
  IconArrowLeft, IconEdit, IconTrash, IconMapPin, IconCurrencyYen,
  IconSparkles, IconExternalLink, IconBrain, IconCheck, IconX,
  IconBuilding, IconTrendingUp, IconShieldCheck, IconTarget,
} from '@tabler/icons-react';
import { useCompanyStore } from '../../stores/useCompanyStore';
import Loading from '../common/Loading';
import type { Company } from '../../types/company';

const SOURCE_BADGE: Record<string, { label: string; color: string }> = {
  manual: { label: '手动添加', color: 'blue' },
  ai_analysis: { label: '🤖 AI 分析', color: 'violet' },
  autopilot: { label: '🚀 全自动', color: 'green' },
  firecrawl: { label: '🔥 Firecrawl', color: 'red' },
  import: { label: '导入', color: 'orange' },
};

export default function CompanyDetail() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const companies = useCompanyStore((s) => s.companies);
  const updateCompany = useCompanyStore((s) => s.updateCompany);
  const removeCompany = useCompanyStore((s) => s.removeCompany);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localCompany, setLocalCompany] = useState<Partial<Company>>({});
  const [reAnalyzing, setReAnalyzing] = useState(false);

  const company = companies.find((c) => c.id === id);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true); setError(null);
      try {
        if (!company && window.electronAPI?.getCompany) {
          const data = await window.electronAPI.getCompany(id!);
          if (!mounted) return;
          if (data) setLocalCompany(data as Company);
          else setError('公司不存在');
        } else if (company) {
          setLocalCompany(company);
        } else {
          setError('公司不存在');
        }
      } catch { if (mounted) setError('加载失败'); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [id, company]);

  const handleSave = async () => {
    if (!id || !localCompany) return;
    setSaving(true);
    try { await updateCompany(id, localCompany as Company); setIsEditing(false); }
    catch { setError('保存失败'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!id || !confirm('确定删除？')) return;
    try { await removeCompany(id); navigate('/companies'); }
    catch { setError('删除失败'); }
  };

  const handleReAnalyze = async () => {
    if (!displayCompany?.name) return;
    setReAnalyzing(true); setError(null);
    try {
      const result = await window.electronAPI.analyzeCompany(displayCompany.name);
      const d = result as any;
      const updated: Partial<Company> = {
        ...displayCompany,
        url: d.url || displayCompany.url,
        industry: d.industry || displayCompany.industry,
        description: d.description || displayCompany.description,
        tags: Array.isArray(d.tags) && d.tags.length > 0 ? d.tags : displayCompany.tags,
        stabilityScore: typeof d.stabilityScore === 'number' ? d.stabilityScore : displayCompany.stabilityScore,
        promotionClarity: typeof d.promotionClarity === 'number' ? d.promotionClarity : displayCompany.promotionClarity,
        aiAnalysis: {
          strengths: d.strengths || [],
          weaknesses: d.weaknesses || [],
          culture_fit: d.culture_fit || 0,
          growth_potential: d.growth_potential || 0,
          recommendations: d.recommendations || [],
          size: d.size || '',
          analyzedAt: new Date().toISOString(),
        },
      };
      await updateCompany(id!, updated as Company);
      setLocalCompany(updated);
    } catch (err: any) {
      setError('AI 分析失败：' + (err.message || err));
    } finally {
      setReAnalyzing(false);
    }
  };

  const getScaleLabel = (scale?: string) =>
    scale === 'large' ? '大型企业' : scale === 'medium' ? '中型企业' : scale === 'startup' ? '初创公司' : scale || '未知';

  if (loading) return <Loading message="加载公司详情..." />;

  const displayCompany = (company || localCompany) as Company;

  if (error || !displayCompany) {
    return (
      <Container size="md" py="xl">
        <Stack align="center" gap="md">
          <Text c="dimmed">{error || '公司不存在'}</Text>
          <Button onClick={() => navigate('/companies')}>返回列表</Button>
        </Stack>
      </Container>
    );
  }

  const srcBadge = SOURCE_BADGE[displayCompany.source] || { label: displayCompany.source || '未知', color: 'gray' };
  const ai = displayCompany.aiAnalysis;

  return (
    <Container size="md" py="xl">
      <Group justify="space-between" mb="xl">
        <Button variant="default" leftSection={<IconArrowLeft size={16} />} onClick={() => navigate('/companies')}>返回列表</Button>
        <Group>
          {!isEditing ? (
            <>
              <Button variant="light" leftSection={<IconEdit size={16} />} onClick={() => setIsEditing(true)}>编辑</Button>
              <Button variant="light" color="red" leftSection={<IconTrash size={16} />} onClick={handleDelete}>删除</Button>
            </>
          ) : (
            <>
              <Button variant="default" onClick={() => setIsEditing(false)}>取消</Button>
              <Button onClick={handleSave} loading={saving}>保存</Button>
            </>
          )}
        </Group>
      </Group>

      <Tabs defaultValue="info">
        <Tabs.List mb="lg">
          <Tabs.Tab value="info">基本信息</Tabs.Tab>
          <Tabs.Tab value="ai-analysis">🤖 AI 分析</Tabs.Tab>
          <Tabs.Tab value="evaluation">评估分析</Tabs.Tab>
        </Tabs.List>

        {/* Tab: 基本信息 */}
        <Tabs.Panel value="info">
          <Card withBorder shadow="sm" radius="md" padding="lg">
            <Stack gap="md">
              <Group justify="space-between">
                <div>
                  <Group gap="sm">
                    <Title order={3}>{displayCompany.name}</Title>
                    <Badge color={srcBadge.color} variant="light">{srcBadge.label}</Badge>
                  </Group>
                  <Text c="dimmed">{displayCompany.industry}</Text>
                </div>
                <Badge size="lg" color="blue" variant="light">{getScaleLabel(displayCompany.scale)}</Badge>
              </Group>

              {displayCompany.url && (
                <Anchor href={displayCompany.url} target="_blank">
                  <Group gap={4}><IconExternalLink size={16} /><Text size="sm">公司官网：{displayCompany.url}</Text></Group>
                </Anchor>
              )}

              {isEditing ? (
                <Stack gap="md">
                  <Textarea label="公司简介" value={localCompany.description || ''} onChange={e => setLocalCompany({ ...localCompany, description: e.currentTarget.value })} minRows={3} />
                  <NumberInput label="稳定性评分" min={0} max={100} value={localCompany.stabilityScore} onChange={v => setLocalCompany({ ...localCompany, stabilityScore: Number(v) || 0 })} />
                  <NumberInput label="晋升清晰度" min={0} max={100} value={localCompany.promotionClarity} onChange={v => setLocalCompany({ ...localCompany, promotionClarity: Number(v) || 0 })} />
                </Stack>
              ) : (
                <Stack gap="sm">
                  {displayCompany.description && <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>{displayCompany.description}</Text>}
                  <Group gap="lg">
                    <Group gap="xs"><IconMapPin size={16} /><Text size="sm">{displayCompany.location.city}{displayCompany.location.district ? ` · ${displayCompany.location.district}` : ''}</Text></Group>
                    {displayCompany.fundingStage && <Group gap="xs"><IconCurrencyYen size={16} /><Text size="sm">{displayCompany.fundingStage}</Text></Group>}
                  </Group>
                </Stack>
              )}

              <Divider />

              <Grid>
                <Grid.Col span={6}>
                  <Text size="sm" c="dimmed">稳定性评分</Text>
                  <Group gap="xs"><Rating value={Math.round(displayCompany.stabilityScore / 20)} readOnly fractions={2} /><Text fw={500}>{displayCompany.stabilityScore} 分</Text></Group>
                </Grid.Col>
                <Grid.Col span={6}>
                  <Text size="sm" c="dimmed">晋升清晰度</Text>
                  <Group gap="xs"><Rating value={Math.round(displayCompany.promotionClarity / 20)} readOnly fractions={2} /><Text fw={500}>{displayCompany.promotionClarity} 分</Text></Group>
                </Grid.Col>
              </Grid>

              {displayCompany.tags.length > 0 && (
                <>
                  <Divider />
                  <Group gap="xs">{displayCompany.tags.map(tag => <Badge key={tag} variant="light" color="gray">{tag}</Badge>)}</Group>
                </>
              )}
            </Stack>
          </Card>
        </Tabs.Panel>

        {/* Tab: AI 分析 */}
        <Tabs.Panel value="ai-analysis">
          <Stack gap="lg">
            <Group justify="space-between">
              <Group gap="sm">
                <ThemeIcon size={36} radius="md" color="violet" variant="light"><IconBrain size={18} /></ThemeIcon>
                <div>
                  <Text fw={600}>AI 公司分析报告</Text>
                  <Text size="xs" c="dimmed">{ai?.analyzedAt ? `分析于 ${new Date(ai.analyzedAt).toLocaleString('zh-CN')}` : '尚未分析'}</Text>
                </div>
              </Group>
              <Button leftSection={<IconSparkles size={16} />} loading={reAnalyzing} onClick={handleReAnalyze} variant="gradient" gradient={{ from: 'violet', to: 'blue' }}>
                {ai ? '重新分析' : '开始分析'}
              </Button>
            </Group>

            {ai ? (
              <>
                {/* 评分卡片 */}
                <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
                  <Card withBorder p="md" radius="md">
                    <Group gap="xs"><IconShieldCheck size={16} color="green" /><Text size="xs" c="dimmed">文化匹配</Text></Group>
                    <Text fw={700} size="xl" c="green">{ai.culture_fit}</Text>
                    <Progress value={ai.culture_fit} color="green" size="sm" mt={4} />
                  </Card>
                  <Card withBorder p="md" radius="md">
                    <Group gap="xs"><IconTrendingUp size={16} color="cyan" /><Text size="xs" c="dimmed">成长潜力</Text></Group>
                    <Text fw={700} size="xl" c="cyan">{ai.growth_potential}</Text>
                    <Progress value={ai.growth_potential} color="cyan" size="sm" mt={4} />
                  </Card>
                  <Card withBorder p="md" radius="md">
                    <Group gap="xs"><IconTarget size={16} color="blue" /><Text size="xs" c="dimmed">稳定性</Text></Group>
                    <Text fw={700} size="xl" c="blue">{displayCompany.stabilityScore}</Text>
                    <Progress value={displayCompany.stabilityScore} color="blue" size="sm" mt={4} />
                  </Card>
                  <Card withBorder p="md" radius="md">
                    <Group gap="xs"><IconBuilding size={16} color="orange" /><Text size="xs" c="dimmed">晋升清晰度</Text></Group>
                    <Text fw={700} size="xl" c="orange">{displayCompany.promotionClarity}</Text>
                    <Progress value={displayCompany.promotionClarity} color="orange" size="sm" mt={4} />
                  </Card>
                </SimpleGrid>

                {/* 优势 */}
                {ai.strengths.length > 0 && (
                  <Card withBorder p="md" radius="md">
                    <Text fw={600} c="green" mb="sm">✅ 公司优势</Text>
                    <Stack gap="xs">{ai.strengths.map((s, i) => <Text key={i} size="sm">• {s}</Text>)}</Stack>
                  </Card>
                )}

                {/* 劣势 */}
                {ai.weaknesses.length > 0 && (
                  <Card withBorder p="md" radius="md">
                    <Text fw={600} c="red" mb="sm">⚠️ 公司劣势 / 风险</Text>
                    <Stack gap="xs">{ai.weaknesses.map((w, i) => <Text key={i} size="sm">• {w}</Text>)}</Stack>
                  </Card>
                )}

                {/* 建议 */}
                {ai.recommendations.length > 0 && (
                  <Card withBorder p="md" radius="md">
                    <Text fw={600} c="blue" mb="sm">💡 给求职者的建议</Text>
                    <Stack gap="xs">{ai.recommendations.map((r, i) => <Text key={i} size="sm">• {r}</Text>)}</Stack>
                  </Card>
                )}
              </>
            ) : (
              <Alert color="blue" variant="light" title="提示">
                点击"开始分析"按钮，AI 将自动搜索该公司信息并生成分析报告。
              </Alert>
            )}
          </Stack>
        </Tabs.Panel>

        {/* Tab: 评估分析 */}
        <Tabs.Panel value="evaluation">
          <Card withBorder shadow="sm" radius="md" padding="lg">
            <Stack gap="md">
              <Title order={4}>综合评估</Title>
              <Alert color="blue" title="建议">
                <Text size="sm">
                  该公司适合追求{displayCompany.stabilityScore >= 80 ? '稳定' : '成长'}发展的求职者。
                  {displayCompany.promotionClarity >= 80 ? '晋升路径清晰，长期发展潜力良好。' : '晋升机制可能需要进一步了解。'}
                </Text>
              </Alert>
            </Stack>
          </Card>
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}
