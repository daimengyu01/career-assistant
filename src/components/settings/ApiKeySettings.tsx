import React, { useState, useEffect, useRef } from 'react';
import {
  Container,
  Title,
  Text,
  Stack,
  Button,
  Group,
  PasswordInput,
  Card,
  Alert,
  TextInput,
  Select,
  Switch,
  Divider,
  LoadingOverlay,
} from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { IconArrowLeft, IconRobot, IconCheck, IconPlus, IconTrash, IconBolt, IconAlertTriangle, IconInfoCircle, IconFlame, IconRefresh } from '@tabler/icons-react';
import { reopenDisclaimer } from '../common/DisclaimerDialog';
import { useSettingsStore } from '../../stores/useSettingsStore';

interface AiProvider {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  supportsVision?: boolean; // 是否支持视觉（用于截图 OCR）
}

interface ProviderTemplate {
  name: string;
  baseUrl: string;
  model: string;
}

const PROVIDER_TEMPLATES: ProviderTemplate[] = [
  { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' },
  { name: 'OpenAI', baseUrl: 'https://api.openai.com', model: 'gpt-4o' },
  { name: '智谱AI', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4' },
  { name: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode', model: 'qwen-plus' },
];

const genId = () => `prov-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const ApiKeySettings: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [providers, setProviders] = useState<AiProvider[]>([]);
  const [activeProviderId, setActiveProviderId] = useState<string>('');
  const [visionProviderId, setVisionProviderId] = useState<string>('');

  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  // Firecrawl 配置
  const [fcApiKey, setFcApiKey] = useState('');
  const [fcEndpoint, setFcEndpoint] = useState('');
  const [fcCredits, setFcCredits] = useState<{ remaining: number | string; total: number | string; used: number | string } | null>(null);
  const [fcTesting, setFcTesting] = useState(false);
  const [fcTestResult, setFcTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    loadSettings();
    loadFirecrawlConfig();
  }, []);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const settings = (await window.electronAPI?.getSettings?.()) as {
        aiProviders?: AiProvider[];
        activeProviderId?: string;
        visionProviderId?: string;
      } | undefined;

      // 读取视觉模型 ID（可能为空）
      setVisionProviderId(settings?.visionProviderId || '');

      if (settings?.aiProviders && settings.aiProviders.length > 0) {
        setProviders(settings.aiProviders);
        setActiveProviderId(settings.activeProviderId || settings.aiProviders[0].id);
      } else {
        const initial: AiProvider = {
          id: genId(),
          name: 'DeepSeek',
          baseUrl: 'https://api.deepseek.com',
          apiKey: '',
          model: 'deepseek-chat',
        };
        setProviders([initial]);
        setActiveProviderId(initial.id);
      }
    } catch (err) {
      setError('加载配置失败：' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const loadFirecrawlConfig = async () => {
    try {
      if (window.electronAPI?.firecrawlGetConfig) {
        const config = await window.electronAPI.firecrawlGetConfig();
        if (config) {
          setFcApiKey(config.apiKey || '');
          setFcEndpoint(config.endpoint || '');
          if (config.enabled) {
            loadFirecrawlCredits();
          }
        }
      }
    } catch { /* ignore */ }
  };

  const loadFirecrawlCredits = async () => {
    if (!window.electronAPI?.firecrawlGetCredits) return;
    try {
      const res = await window.electronAPI.firecrawlGetCredits();
      if (res?.success && res.credits) {
        setFcCredits(res.credits);
      }
    } catch { /* ignore */ }
  };

  const handleFcTest = async () => {
    setFcTesting(true);
    setFcTestResult(null);
    try {
      if (window.electronAPI?.firecrawlSaveConfig) {
        await window.electronAPI.firecrawlSaveConfig({ apiKey: fcApiKey, endpoint: fcEndpoint });
      }
      if (window.electronAPI?.firecrawlGetCredits) {
        const res = await window.electronAPI.firecrawlGetCredits();
        if (res?.success) {
          setFcTestResult({ ok: true, msg: '连接成功' });
          if (res.credits) setFcCredits(res.credits);
        } else {
          setFcTestResult({ ok: false, msg: res?.error || '连接失败' });
        }
      }
    } catch (err) {
      setFcTestResult({ ok: false, msg: '连接失败：' + (err as Error).message });
    } finally {
      setFcTesting(false);
    }
  };

  const addProvider = (template?: ProviderTemplate) => {
    const t = template || PROVIDER_TEMPLATES[0];
    const p: AiProvider = { id: genId(), name: t.name, baseUrl: t.baseUrl, apiKey: '', model: t.model };
    setProviders((prev) => [...prev, p]);
    if (!activeProviderId) setActiveProviderId(p.id);
  };

  const updateProvider = (id: string, patch: Partial<AiProvider>) => {
    setProviders((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  // 即时持久化辅助函数：双写 settings + aiProviders，同步 Zustand store
  const persistProviders = async (list: AiProvider[], activeId: string, visionId: string) => {
    const payload = { aiProviders: list, activeProviderId: activeId, visionProviderId: visionId };
    if (window.electronAPI?.saveSettings) {
      await window.electronAPI.saveSettings(payload);
    }
    if (window.electronAPI?.saveAIProviders) {
      await window.electronAPI.saveAIProviders(list, activeId);
    }
    await useSettingsStore.getState().loadFromBackend();
  };

  const removeProvider = async (id: string) => {
    const remaining = providers.filter((p) => p.id !== id);
    const newActive = activeProviderId === id ? (remaining[0]?.id || '') : activeProviderId;
    const newVision = visionProviderId === id ? '' : visionProviderId;
    setProviders(remaining);
    setActiveProviderId(newActive);
    setVisionProviderId(newVision);
    // 即时持久化，确保 electron-store 与 React state 同步
    setSaving(true);
    try {
      await persistProviders(remaining, newActive, newVision);
      setSaved(true);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError('删除后保存失败：' + (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (provider: AiProvider) => {
    setTestingId(provider.id);
    setError(null);
    try {
      const res = await window.electronAPI?.verifyAIProvider?.(provider);
      if (!isMountedRef.current) return;
      if (res?.success) {
        setTestResults((prev) => ({ ...prev, [provider.id]: { ok: true, msg: `连接成功：${res.content}` } }));
      } else {
        setTestResults((prev) => ({ ...prev, [provider.id]: { ok: false, msg: '连接失败，请检查配置' } }));
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setTestResults((prev) => ({ ...prev, [provider.id]: { ok: false, msg: '连接失败：' + (err as Error).message } }));
    } finally {
      if (isMountedRef.current) setTestingId(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      // saveSettings 会把 visionProviderId 一并存入 store；saveAIProviders 只存 providers 和 activeProviderId
      const payload = { aiProviders: providers, activeProviderId, visionProviderId };
      if (window.electronAPI?.saveSettings) {
        await window.electronAPI.saveSettings(payload);
      }
      if (window.electronAPI?.saveAIProviders) {
        await window.electronAPI.saveAIProviders(providers, activeProviderId);
      }
      // 保存 Firecrawl 配置
      if (window.electronAPI?.firecrawlSaveConfig) {
        await window.electronAPI.firecrawlSaveConfig({ apiKey: fcApiKey, endpoint: fcEndpoint });
      }
      setSaved(true);
      // 同步 Zustand store，确保其他依赖 useSettingsStore 的组件看到最新数据
      await useSettingsStore.getState().loadFromBackend();
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError('保存设置失败：' + (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container size="md" py="xl" pos="relative">
      <LoadingOverlay visible={loading} />
      <Group justify="space-between" mb="xl">
        <div>
          <Title order={2} mb="xs">
            AI 配置
          </Title>
          <Text c="dimmed">配置 AI 服务提供商和模型，用于智能分析和推荐</Text>
        </div>
        <Button variant="default" leftSection={<IconArrowLeft size={16} />} onClick={() => navigate(-1)}>
          返回
        </Button>
      </Group>

      {error && (
        <Alert color="red" mb="lg" title="错误">
          {error}
        </Alert>
      )}
      {saved && (
        <Alert color="green" mb="lg" title="成功" icon={<IconCheck size={16} />}>
          设置已保存
        </Alert>
      )}

      {/* 风控与安全提示横幅 */}
      <Alert color="orange" variant="light" mb="lg" icon={<IconAlertTriangle size={18} />} title="安全提示">
        <Stack gap="xs">
          <Text size="sm">
            · API Key 以加密形式存储在本地，不会上传服务器。请妥善保管，切勿泄露。
          </Text>
          <Text size="sm">
            · 调用第三方 API 产生的费用由用户自行承担。
          </Text>
          <Text size="sm">
            · 职位抓取功能可能触发招聘网站风控，请勿频繁抓取，后果自负。
          </Text>
          <Button
            variant="subtle"
            size="xs"
            leftSection={<IconInfoCircle size={14} />}
            onClick={() => reopenDisclaimer()}
          >
            重新查看完整免责公告
          </Button>
        </Stack>
      </Alert>

      {/* 活跃提供商 + 快速添加 */}
      <Card withBorder shadow="sm" radius="md" padding="lg" mb="lg">
        <Group gap="md" mb="md">
          <IconRobot size={24} color="blue" />
          <div>
            <Title order={4}>当前活跃提供商</Title>
            <Text size="sm" c="dimmed">
              选择默认使用的 AI 提供商，或快速添加预置模板
            </Text>
          </div>
        </Group>

        <Stack gap="md">
          <Select
            label="活跃提供商"
            placeholder="请选择活跃提供商"
            data={providers.map((p) => ({ value: p.id, label: `${p.name} · ${p.model}` }))}
            value={activeProviderId || undefined}
            onChange={async (val) => {
              if (!val) return;
              setActiveProviderId(val);
              try {
                await persistProviders(providers, val, visionProviderId);
                setSaved(true);
                if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
                savedTimerRef.current = setTimeout(() => setSaved(false), 3000);
              } catch (err) {
                setError('切换活跃提供商失败：' + (err as Error).message);
              }
            }}
          />

          <Select
            label="视觉模型（用于截图 OCR）"
            placeholder="请选择支持视觉的模型"
            data={providers
              .filter((p) => p.supportsVision)
              .map((p) => ({ value: p.id, label: `${p.name} · ${p.model}` }))}
            value={visionProviderId || undefined}
            onChange={async (val) => {
              const newVision = val || '';
              setVisionProviderId(newVision);
              try {
                await persistProviders(providers, activeProviderId, newVision);
                setSaved(true);
                if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
                savedTimerRef.current = setTimeout(() => setSaved(false), 3000);
              } catch (err) {
                setError('切换视觉模型失败：' + (err as Error).message);
              }
            }}
            clearable
          />

          <Divider label="快速添加预置模板" labelPosition="center" />

          <Group gap="xs">
            {PROVIDER_TEMPLATES.map((t) => (
              <Button
                key={t.name}
                variant="light"
                leftSection={<IconPlus size={14} />}
                onClick={() => addProvider(t)}
              >
                {t.name}
              </Button>
            ))}
            <Button variant="outline" leftSection={<IconPlus size={14} />} onClick={() => addProvider()}>
              自定义
            </Button>
          </Group>
        </Stack>
      </Card>

      {/* Provider 列表 */}
      <Stack gap="md">
        {providers.length === 0 && (
          <Alert color="yellow" title="暂无提供商">
            点击上方按钮添加一个 AI 提供商配置。
          </Alert>
        )}

        {providers.map((p, index) => {
          const result = testResults[p.id];
          return (
            <Card key={p.id} withBorder shadow="sm" radius="md" padding="lg">
              <Stack gap="md">
                <Group justify="space-between" align="center">
                  <Group gap="sm" align="center">
                    <Switch
                      checked={activeProviderId === p.id}
                      onChange={async (e) => {
                        if (!e.currentTarget.checked) return;
                        setActiveProviderId(p.id);
                        try {
                          await persistProviders(providers, p.id, visionProviderId);
                          setSaved(true);
                          if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
                          savedTimerRef.current = setTimeout(() => setSaved(false), 3000);
                        } catch (err) {
                          setError('切换活跃提供商失败：' + (err as Error).message);
                        }
                      }}
                      label={activeProviderId === p.id ? '活跃中' : '设为活跃'}
                    />
                    <BadgeStatic label={`#${index + 1}`} />
                  </Group>
                  <Button
                    variant="subtle"
                    color="red"
                    size="xs"
                    leftSection={<IconTrash size={14} />}
                    onClick={() => removeProvider(p.id)}
                  >
                    删除
                  </Button>
                </Group>

                <TextInput
                  label="名称"
                  placeholder="例如：DeepSeek"
                  value={p.name}
                  onChange={(e) => updateProvider(p.id, { name: e.currentTarget.value })}
                />

                <TextInput
                  label="Base URL"
                  placeholder="https://api.example.com"
                  value={p.baseUrl}
                  onChange={(e) => updateProvider(p.id, { baseUrl: e.currentTarget.value })}
                />

                <PasswordInput
                  label="API Key"
                  placeholder="请输入 API Key"
                  value={p.apiKey}
                  onChange={(e) => updateProvider(p.id, { apiKey: e.currentTarget.value })}
                />

                <TextInput
                  label="模型"
                  placeholder="例如：deepseek-chat"
                  value={p.model}
                  onChange={(e) => updateProvider(p.id, { model: e.currentTarget.value })}
                />

                <Switch
                  label="支持视觉（用于截图 OCR）"
                  checked={!!p.supportsVision}
                  onChange={(e) => updateProvider(p.id, { supportsVision: e.currentTarget.checked })}
                />

                <Group justify="flex-end">
                  <Button
                    variant="light"
                    leftSection={<IconBolt size={14} />}
                    loading={testingId === p.id}
                    onClick={() => handleTest(p)}
                  >
                    测试连接
                  </Button>
                </Group>

                {result && (
                  <Alert color={result.ok ? 'green' : 'red'} icon={<IconCheck size={16} />} title={result.ok ? '成功' : '失败'}>
                    {result.msg}
                  </Alert>
                )}
              </Stack>
            </Card>
          );
        })}
      </Stack>

      {/* Firecrawl 配置 */}
      <Card withBorder shadow="sm" radius="md" padding="lg" mb="lg">
        <Stack gap="md">
          <Group gap="md" mb="xs">
            <IconFlame size={24} color="orange" />
            <div>
              <Title order={4}>Firecrawl 配置（可选）</Title>
              <Text size="sm" c="dimmed">
                Firecrawl 是一个网页爬取 API，可将网页转为干净 Markdown。配置后可作为搜索源使用。
                <Text component="a" href="https://firecrawl.dev" target="_blank" size="sm" c="blue" ml={4}>获取 API Key →</Text>
              </Text>
            </div>
          </Group>

          <PasswordInput
            label="Firecrawl API Key"
            placeholder="fc-xxxxxxxxxxxx"
            value={fcApiKey}
            onChange={(e) => setFcApiKey(e.currentTarget.value)}
          />

          <TextInput
            label="自部署端点（可选）"
            placeholder="https://your-firecrawl-instance.com"
            value={fcEndpoint}
            onChange={(e) => setFcEndpoint(e.currentTarget.value)}
            description="如使用 Firecrawl 云服务，留空即可"
          />

          <Group justify="space-between">
            <Group gap="xs">
              <Button
                variant="light"
                leftSection={<IconBolt size={14} />}
                loading={fcTesting}
                disabled={!fcApiKey.trim()}
                onClick={handleFcTest}
              >
                测试连接
              </Button>
              <Button
                variant="subtle"
                leftSection={<IconRefresh size={14} />}
                disabled={!fcApiKey.trim()}
                onClick={loadFirecrawlCredits}
              >
                刷新额度
              </Button>
              <Button
                variant="subtle"
                color="red"
                leftSection={<IconTrash size={14} />}
                disabled={!fcApiKey.trim()}
                onClick={async () => {
                  setFcApiKey('');
                  setFcEndpoint('');
                  setFcCredits(null);
                  setFcTestResult(null);
                  // 即时清除 Firecrawl 配置，不等"保存设置"
                  try {
                    if (window.electronAPI?.firecrawlSaveConfig) {
                      await window.electronAPI.firecrawlSaveConfig({ apiKey: '', endpoint: '' });
                    }
                    await useSettingsStore.getState().loadFromBackend();
                    setSaved(true);
                    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
                    savedTimerRef.current = setTimeout(() => setSaved(false), 3000);
                  } catch (err) {
                    setError('清除 Firecrawl 配置失败：' + (err as Error).message);
                  }
                }}
              >
                清除配置
              </Button>
            </Group>
            <Text size="xs" c="dimmed">
              {fcApiKey ? '✅ 已配置' : '⚪ 未配置（不影响其他功能）'}
            </Text>
          </Group>

          {fcTestResult && (
            <Alert color={fcTestResult.ok ? 'green' : 'red'} icon={<IconCheck size={16} />}>
              {fcTestResult.msg}
            </Alert>
          )}

          {fcCredits && (
            <Card withBorder p="md" radius="md" bg="var(--mantine-color-orange-0)">
              <Group justify="space-around">
                <div style={{ textAlign: 'center' }}>
                  <Text size="xl" fw={700} c="orange">{fcCredits.remaining}</Text>
                  <Text size="xs" c="dimmed">剩余额度</Text>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <Text size="xl" fw={700} c="blue">{fcCredits.total}</Text>
                  <Text size="xs" c="dimmed">总额度</Text>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <Text size="xl" fw={700} c="red">{fcCredits.used}</Text>
                  <Text size="xs" c="dimmed">已使用</Text>
                </div>
              </Group>
            </Card>
          )}
        </Stack>
      </Card>

      <Group justify="flex-end" mt="lg">
        <Button variant="default" onClick={() => navigate(-1)}>
          取消
        </Button>
        <Button onClick={handleSave} loading={saving}>
          保存设置
        </Button>
      </Group>
    </Container>
  );
};

// 简单的内联 Badge 包装，避免额外 import 冲突
const BadgeStatic: React.FC<{ label: string }> = ({ label }) => (
  <Text size="xs" c="dimmed">
    {label}
  </Text>
);

export default ApiKeySettings;
