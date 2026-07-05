import { useState, useEffect, useMemo } from 'react';
import {
  Container, Title, Text, Stack, Button, Group, TextInput, Select,
  Card, Badge, SimpleGrid, Pagination, Alert, Center, Divider, Anchor,
} from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { IconPlus, IconSearch, IconFilter, IconBuilding, IconExternalLink } from '@tabler/icons-react';
import { useCompanyStore } from '../../stores/useCompanyStore';
import type { Company, CompanyFilters } from '../../types/company';
import { INDUSTRIES } from '../../constants/company';
import Loading from '../common/Loading';

const SOURCE_BADGE: Record<string, { label: string; color: string }> = {
  manual: { label: '手动添加', color: 'blue' },
  ai_analysis: { label: '🤖 AI 分析', color: 'violet' },
  autopilot: { label: '🚀 全自动', color: 'green' },
  firecrawl: { label: '🔥 Firecrawl', color: 'red' },
  import: { label: '导入', color: 'orange' },
};

export default function CompanyList() {
  const navigate = useNavigate();
  const companies = useCompanyStore((s) => s.companies);
  const filters = useCompanyStore((s) => s.filters);
  const setFilters = useCompanyStore((s) => s.setFilters);
  const setCompanies = useCompanyStore((s) => s.setCompanies);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [jobCounts, setJobCounts] = useState<Record<string, number>>({});
  const itemsPerPage = 9;

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true); setError(null);
      try {
        if (window.electronAPI?.getCompanies) {
          const data = await window.electronAPI.getCompanies();
          if (!mounted) return;
          setCompanies(Array.isArray(data) ? (data as Company[]) : []);
        }
      } catch { if (mounted) setError('加载公司列表失败'); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [setCompanies]);

  // 异步加载每家公司的关联职位数
  useEffect(() => {
    let mounted = true;
    if (!window.electronAPI?.getCompanyJobs || companies.length === 0) return;
    (async () => {
      const counts: Record<string, number> = {};
      await Promise.all(companies.map(async (c) => {
        try {
          const jobs = await window.electronAPI.getCompanyJobs(c.id);
          counts[c.id] = Array.isArray(jobs) ? jobs.length : 0;
        } catch { counts[c.id] = 0; }
      }));
      if (mounted) setJobCounts(counts);
    })();
    return () => { mounted = false; };
  }, [companies]);

  const filtered = useMemo(() =>
    companies.filter(c => {
      if (filters.industry && c.industry !== filters.industry) return false;
      if (filters.city && c.location.city !== filters.city) return false;
      if (filters.minStabilityScore && c.stabilityScore < filters.minStabilityScore) return false;
      return true;
    }), [companies, filters]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginated = useMemo(() => filtered.slice((page - 1) * itemsPerPage, page * itemsPerPage), [filtered, page]);

  useEffect(() => { if (totalPages > 0 && page > totalPages) setPage(1); }, [totalPages, page]);

  const handleFilter = (key: keyof CompanyFilters, value: string | number | undefined) => {
    setFilters({ ...filters, [key]: value }); setPage(1);
  };

  const stabilityColor = (s: number) => s >= 80 ? 'green' : s >= 60 ? 'yellow' : 'red';

  if (loading) return <Loading message="加载公司列表..." />;

  return (
    <Container size="lg" py="xl">
      <Group justify="space-between" mb="xl">
        <div>
          <Title order={2}>企业评估</Title>
          <Text c="dimmed">管理目标公司，AI 自动分析公司信息、官网、优劣势</Text>
        </div>
        <Button leftSection={<IconPlus size={16} />} onClick={() => navigate('/companies/new')}>添加公司</Button>
      </Group>

      {error && <Alert color="red" mb="lg" title="错误">{error}</Alert>}

      <Card withBorder shadow="sm" radius="md" padding="lg" mb="lg">
        <Group gap="md" wrap="wrap">
          <Select placeholder="筛选行业" data={INDUSTRIES} clearable value={filters.industry}
            onChange={v => handleFilter('industry', v || undefined)} style={{ minWidth: 150 }} />
          <TextInput placeholder="筛选城市" value={filters.city || ''} leftSection={<IconSearch size={16} />}
            onChange={e => handleFilter('city', e.currentTarget.value || undefined)} style={{ minWidth: 150 }} />
          <Select placeholder="最低稳定性" data={[{ value: '60', label: '60分以上' }, { value: '70', label: '70分以上' }, { value: '80', label: '80分以上' }]}
            clearable value={filters.minStabilityScore?.toString()}
            onChange={v => handleFilter('minStabilityScore', v ? Number(v) : undefined)} style={{ minWidth: 150 }} />
          <Button variant="subtle" leftSection={<IconFilter size={16} />} onClick={() => { setFilters({}); setPage(1); }}>清除</Button>
        </Group>
      </Card>

      {paginated.length === 0 ? (
        <Center py="xl">
          <Stack align="center" gap="md">
            <IconBuilding size={48} color="gray" />
            <Text c="dimmed">暂无公司数据</Text>
            <Button onClick={() => navigate('/companies/new')}>添加第一家</Button>
          </Stack>
        </Center>
      ) : (
        <>
          <SimpleGrid cols={{ base: 1, md: 2, lg: 3 }} spacing="lg">
            {paginated.map(company => {
              const srcBadge = SOURCE_BADGE[company.source] || { label: company.source || '未知', color: 'gray' };
              return (
                <Card key={company.id} withBorder shadow="sm" padding="lg" radius="md"
                  style={{ cursor: 'pointer' }} onClick={() => navigate(`/companies/${company.id}`)}>
                  <Stack gap="sm">
                    <Group justify="space-between">
                      <Text fw={500} size="lg" lineClamp={1}>{company.name}</Text>
                      <Badge color={srcBadge.color} variant="light" size="sm">{srcBadge.label}</Badge>
                    </Group>

                    <Group gap="xs">
                      <Badge color={company.scale === 'large' ? 'blue' : company.scale === 'medium' ? 'yellow' : 'gray'} variant="light" size="sm">
                        {company.scale === 'large' ? '大型' : company.scale === 'medium' ? '中型' : '初创'}
                      </Badge>
                      {(company.source === 'autopilot' || company.source === 'ai_analysis') && (
                        <Badge color="violet" variant="light" size="sm">AI 自动识别</Badge>
                      )}
                      <Text size="sm" c="dimmed">{company.industry} · {company.location.city}</Text>
                    </Group>

                    {company.url && (
                      <Anchor href={company.url} target="_blank" size="xs" onClick={e => e.stopPropagation()}>
                        <Group gap={4}><IconExternalLink size={12} /><Text size="xs" lineClamp={1}>{company.url}</Text></Group>
                      </Anchor>
                    )}

                    <Group gap={4}>
                      {company.tags.slice(0, 3).map(tag => (
                        <Badge key={tag} variant="light" color="gray" size="xs">{tag}</Badge>
                      ))}
                    </Group>

                    <Divider my="xs" />

                    <Group justify="space-between">
                      <div>
                        <Text size="xs" c="dimmed">稳定性</Text>
                        <Badge color={stabilityColor(company.stabilityScore)} variant="light">{company.stabilityScore} 分</Badge>
                      </div>
                      <div>
                        <Text size="xs" c="dimmed">晋升清晰度</Text>
                        <Text fw={500} size="sm">{company.promotionClarity} 分</Text>
                      </div>
                      <div>
                        <Text size="xs" c="dimmed">关联职位</Text>
                        <Badge color="grape" variant="light">{jobCounts[company.id] ?? '...'} 个</Badge>
                      </div>
                      {company.aiAnalysis?.growth_potential != null && (
                        <div>
                          <Text size="xs" c="dimmed">成长潜力</Text>
                          <Badge color="cyan" variant="light">{company.aiAnalysis.growth_potential} 分</Badge>
                        </div>
                      )}
                    </Group>
                  </Stack>
                </Card>
              );
            })}
          </SimpleGrid>

          {totalPages > 1 && (
            <Group justify="center" mt="xl">
              <Pagination value={page} onChange={setPage} total={totalPages} siblings={1} boundaries={1} />
            </Group>
          )}
        </>
      )}
    </Container>
  );
}
