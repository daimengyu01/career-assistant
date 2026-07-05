import { useState, useEffect } from 'react';
import {
  Container, Title, Text, Stack, Button, Group, Card, Badge, Grid,
  NumberInput, Textarea, Alert, Tabs, Rating, Divider, Progress,
  Anchor, ThemeIcon, SimpleGrid, Paper,
} from '@mantine/core';
import { useNavigate, useParams } from 'react-router-dom';
import {
  IconArrowLeft, IconEdit, IconTrash, IconMapPin, IconCurrencyYen,
  IconSparkles, IconExternalLink, IconBrain,
  IconBuilding, IconTrendingUp, IconShieldCheck, IconTarget,
  IconBriefcase, IconAlertTriangle, IconRoute,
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
  const [companyJobs, setCompanyJobs] = useState<any[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [careerPathStages, setCareerPathStages] = useState<any[]>([]);
  const [hasCareerPath, setHasCareerPath] = useState<boolean | null>(null);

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

  // 加载该公司关联职位 & 职业路径关联阶段
  useEffect(() => {
    let mounted = true;
    const cId = company?.id || localCompany.id || id;
    const cName = company?.name || localCompany.name;
    if (!cId) return;
    (async () => {
      // 评估分析 Tab：获取关联职位
      setJobsLoading(true);
      try {
        const jobs = await window.electronAPI?.getCompanyJobs?.(cId);
        if (!mounted) return;
        setCompanyJobs(Array.isArray(jobs) ? jobs : []);
      } catch { if (mounted) setCompanyJobs([]); }
      finally { if (mounted) setJobsLoading(false); }

      // 职业路径关联 Tab：读取持久化的 careerPath
      try {
        const all = await window.electronAPI?.getAssessments?.();
        if (!mounted) return;
        const records = (Array.isArray(all) ? all : [])
          .filter((r: any) => r.type === 'career_path')
          .sort((a: any, b: any) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        if (records.length > 0 && cName) {
          setHasCareerPath(true);
          const cp = records[0].data as any;
          const stages = (cp.stages || []).filter((s: any) =>
            (s.companies || []).some((c: string) =>
              c === cName || c.includes(cName) || cName.includes(c)
            )
          );
          setCareerPathStages(stages);
        } else {
          setHasCareerPath(false);
          setCareerPathStages([]);
        }
      } catch { if (mounted) { setHasCareerPath(false); setCareerPathStages([]); } }
    })();
    return () => { mounted = false; };
  }, [id, company, localCompany.id, localCompany.name]);

  const handleSave = async () => {
    if (!id || Object.keys(localCompany).length === 0) return;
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
          <Tabs.Tab value="career-path">职业路径关联</Tabs.Tab>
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
          <Stack gap="md">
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

            <Card withBorder shadow="sm" radius="md" padding="lg">
              <Stack gap="md">
                <Group justify="space-between">
                  <Title order={4}>关联职位</Title>
                  <Badge variant="light" color="grape">{companyJobs.length} 个</Badge>
                </Group>
                {jobsLoading ? (
                  <Text size="sm" c="dimmed">加载中...</Text>
                ) : companyJobs.length === 0 ? (
                  <Alert color="gray" variant="light">
                    <Text size="sm">该公司暂无关联职位。可在「职位扫描」中抓取职位后自动关联到该企业。</Text>
                  </Alert>
                ) : (
                  <Stack gap="sm">
                    {companyJobs.map((job: any) => (
                      <Paper key={job.id} p="sm" radius="md" withBorder>
                        <Group justify="space-between" align="flex-start">
                          <div style={{ minWidth: 0 }}>
                            <Text size="sm" fw={500} lineClamp={1}>{job.title}</Text>
                            {job.salary && <Text size="xs" c="dimmed">{job.salary}</Text>}
                            {job.location_city && <Text size="xs" c="dimmed">{job.location_city}</Text>}
                          </div>
                          {typeof job.score_numeric === 'number' ? (
                            <Badge
                              color={job.score_numeric >= 70 ? 'green' : job.score_numeric >= 50 ? 'yellow' : 'red'}
                              variant="light"
                            >
                              评估 {job.score_numeric} 分
                            </Badge>
                          ) : (
                            <Badge color="gray" variant="light">未评估</Badge>
                          )}
                        </Group>
                      </Paper>
                    ))}
                  </Stack>
                )}
              </Stack>
            </Card>
          </Stack>
        </Tabs.Panel>

        {/* Tab: 职业路径关联 */}
        <Tabs.Panel value="career-path">
          <Stack gap="md">
            {hasCareerPath === false ? (
              <Alert color="blue" variant="light" title="暂无职业路径数据" icon={<IconRoute size={16} />}>
                <Text size="sm">请先完成测评并生成职业路径，才能查看该公司在职业规划中的关联信息。</Text>
                <Button size="xs" mt="sm" leftSection={<IconRoute size={14} />} onClick={() => navigate('/assessment/career-match')}>
                  去生成职业路径
                </Button>
              </Alert>
            ) : careerPathStages.length === 0 ? (
              <Alert color="gray" variant="light" title="未在职业路径中关联">
                <Text size="sm">当前职业路径中未提及「{displayCompany.name}」，该公司可能不在你的规划路径上，或可重新生成职业路径。</Text>
              </Alert>
            ) : (
              <>
                <Group gap="sm">
                  <ThemeIcon size={36} radius="md" color="blue" variant="light"><IconRoute size={18} /></ThemeIcon>
                  <div>
                    <Text fw={600}>「{displayCompany.name}」在你的职业路径中</Text>
                    <Text size="xs" c="dimmed">共出现在 {careerPathStages.length} 个阶段</Text>
                  </div>
                </Group>
                {careerPathStages.map((stage, i) => (
                  <Card key={i} withBorder shadow="sm" radius="md" padding="lg">
                    <Stack gap="sm">
                      <Group gap="sm">
                        <Badge variant="light" color="blue">{stage.ageRange}</Badge>
                        <Text fw={600}>{stage.title}</Text>
                      </Group>

                      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                        <Group gap="xs" align="flex-start">
                          <IconBriefcase size={14} color="gray" style={{ marginTop: 2 }} />
                          <div>
                            <Text size="xs" c="dimmed">岗位角色</Text>
                            <Text size="sm" fw={500}>{stage.role}</Text>
                          </div>
                        </Group>
                        <Group gap="xs" align="flex-start">
                          <IconCurrencyYen size={14} color="gray" style={{ marginTop: 2 }} />
                          <div>
                            <Text size="xs" c="dimmed">薪资范围</Text>
                            <Text size="sm" fw={500}>{stage.salary}</Text>
                          </div>
                        </Group>
                      </SimpleGrid>

                      {Array.isArray(stage.skills) && stage.skills.length > 0 && (
                        <Group gap={4}>
                          <Text size="xs" c="dimmed">技能要求：</Text>
                          {stage.skills.map((s: string, j: number) => (
                            <Badge key={j} size="xs" variant="light">{s}</Badge>
                          ))}
                        </Group>
                      )}

                      {stage.warning && (
                        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={16} />}>
                          <Text size="sm" fw={500}>陷阱提醒：{stage.warning}</Text>
                        </Alert>
                      )}

                      {stage.description && (
                        <Paper p="sm" radius="md" style={{ background: 'var(--mantine-color-gray-0)' }}>
                          <Text size="sm" style={{ lineHeight: 1.7 }}>{stage.description}</Text>
                        </Paper>
                      )}
                    </Stack>
                  </Card>
                ))}
              </>
            )}
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}
