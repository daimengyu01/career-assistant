import { useState, useEffect, useRef } from 'react';
import {
  Container,
  Title,
  Text,
  Stack,
  Button,
  Group,
  Card,
  Badge,
  Progress,
  Alert,
  Stepper,
  Paper,
  SimpleGrid,
  ThemeIcon,
  Divider,
  ScrollArea,
  Center,
  Loader,
  Code,
} from '@mantine/core';
import {
  IconRocket,
  IconFileText,
  IconSearch,
  IconChartBar,
  IconFileDescription,
  IconMessageCircle,
  IconCheck,
  IconX,
  IconPlayerPlay,
  IconRefresh,
  IconStar,
  IconArrowRight,
  IconClock,
  IconSparkles,
  IconListDetails,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { useUserStore } from '../../stores/useUserStore';
import { useJobScanStore } from '../../stores/useJobScanStore';
import { useEvaluationStore } from '../../stores/useEvaluationStore';
import { useTrackerStore } from '../../stores/useTrackerStore';
import { useInterviewStore } from '../../stores/useInterviewStore';
import { useResumeStore } from '../../stores/useResumeStore';
import { JobStatus } from '../../services/ai/AIServiceAdapter';

type StepStatus = 'idle' | 'running' | 'done' | 'error';

interface PipelineStep {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  status: StepStatus;
  detail?: string;
  result?: any;
}

export default function AutoPilot() {
  const navigate = useNavigate();
  const profile = useUserStore((s) => s.profile);
  const resumeText = useUserStore((s) => s.profile?.resumeText) || '';
  const selfIntro = useUserStore((s) => s.profile?.selfIntro) || '';
  const [running, setRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);

  // 组件挂载时加载最新 profile
  useEffect(() => {
    useUserStore.getState().loadFromBackend();
  }, []);
  const [steps, setSteps] = useState<PipelineStep[]>([
    { id: 'parse', label: 'AI 分析简历', description: '从简历中提取技能、经历、兴趣等结构化信息', icon: <IconFileText size={20} />, status: 'idle' },
    { id: 'search', label: '智能搜索岗位', description: '根据你的资料自动生成搜索词，搜索匹配岗位', icon: <IconSearch size={20} />, status: 'idle' },
    { id: 'evaluate', label: 'AI 评估匹配度', description: '对搜索到的岗位进行10维度智能评估', icon: <IconChartBar size={20} />, status: 'idle' },
    { id: 'track', label: '自动创建跟踪', description: '为高分岗位自动创建投递跟踪记录', icon: <IconListDetails size={20} />, status: 'idle' },
    { id: 'resume', label: '生成优化简历', description: '为TOP岗位生成针对性优化简历', icon: <IconFileDescription size={20} />, status: 'idle' },
    { id: 'interview', label: '生成面试准备', description: '为TOP岗位生成STAR故事和面试题', icon: <IconMessageCircle size={20} />, status: 'idle' },
  ]);
  const [summary, setSummary] = useState<{
    jobsFound: number;
    jobsEvaluated: number;
    topJobs: number;
    tracksCreated: number;
    resumesGenerated: number;
    storiesGenerated: number;
  } | null>(null);
  const abortRef = useRef(false);

  const updateStep = (id: string, updates: Partial<PipelineStep>) => {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
  };

  const startPipeline = async () => {
    // 确保 profile 已加载
    if (!profile) {
      await useUserStore.getState().loadFromBackend();
    }
    const currentProfile = useUserStore.getState().profile || {
      id: 'default',
      name: '求职者',
      age: 22,
      major: '计算机科学',
      personality: {},
      interests: [],
      riskPreference: 'balanced',
    } as any;

    setRunning(true);
    abortRef.current = false;
    setSummary(null);

    let jobsFound = 0;
    let jobsEvaluated = 0;
    let topJobs = 0;
    let tracksCreated = 0;
    let resumesGenerated = 0;
    let storiesGenerated = 0;

    try {
      // ===== Step 1: AI 分析简历 =====
      setCurrentStep(0);
      updateStep('parse', { status: 'running' });
      
      const parsedProfile = await window.electronAPI.parseResume(resumeText || currentProfile.selfIntro || '暂无简历');
      if (abortRef.current) return;
      
      // 自动填充用户资料
      await useUserStore.getState().updateProfile({
        name: (parsedProfile as any).name || currentProfile.name,
        major: (parsedProfile as any).major || currentProfile.major,
        age: (parsedProfile as any).age || currentProfile.age,
        education: (parsedProfile as any).education,
        graduationYear: (parsedProfile as any).graduationYear,
        careerGoals: (parsedProfile as any).careerGoals,
        selfIntro: (parsedProfile as any).selfIntro || currentProfile.selfIntro,
        interests: (parsedProfile as any).interests || currentProfile.interests,
      } as any);
      
      updateStep('parse', { 
        status: 'done', 
        detail: `提取了 ${(parsedProfile as any).skills?.length || 0} 项技能，${(parsedProfile as any).interests?.length || 0} 个兴趣方向`,
        result: parsedProfile,
      });

      // ===== Step 2: 智能搜索岗位 =====
      setCurrentStep(1);
      updateStep('search', { status: 'running' });
      
      const queries = await window.electronAPI.suggestSearchQueries(parsedProfile);
      if (abortRef.current) return;
      
      let allJobs: any[] = [];
      for (const query of (queries as string[]).slice(0, 3)) {
        try {
          const results = await window.electronAPI.searchJobs(query);
          if (Array.isArray(results)) {
            allJobs = [...allJobs, ...results];
          }
        } catch {
          // 搜索失败继续下一个
        }
      }
      
      // 去重
      const seen = new Set<string>();
      allJobs = allJobs.filter((j) => {
        const key = `${j.title}-${j.company}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      
      jobsFound = allJobs.length;
      
      // 保存到数据库
      if (allJobs.length > 0) {
        await window.electronAPI.saveJobs(allJobs);
        await useJobScanStore.getState().loadFromBackend();
      }
      
      updateStep('search', { 
        status: 'done', 
        detail: `搜索了 ${(queries as string[]).length} 个关键词，找到 ${jobsFound} 个岗位`,
      });

      // ===== Step 3: AI 评估匹配度 =====
      setCurrentStep(2);
      updateStep('evaluate', { status: 'running' });
      
      const cv = resumeText || currentProfile.selfIntro || '';
      const topJobList = allJobs.slice(0, 10); // 只评估前10个
      
      for (let i = 0; i < topJobList.length; i++) {
        if (abortRef.current) return;
        try {
          await useEvaluationStore.getState().evaluateJob(topJobList[i], currentProfile, cv);
          jobsEvaluated++;
        } catch {
          // 评估失败继续
        }
      }
      
      const recommended = useEvaluationStore.getState().getRecommendedJobs();
      topJobs = recommended.length;
      
      updateStep('evaluate', { 
        status: 'done', 
        detail: `评估了 ${jobsEvaluated} 个岗位，${topJobs} 个达到推荐标准`,
      });

      // ===== Step 4: 自动创建跟踪 =====
      setCurrentStep(3);
      updateStep('track', { status: 'running' });
      
      for (const rec of recommended.slice(0, 5)) {
        if (abortRef.current) return;
        try {
          await useTrackerStore.getState().addApplication({
            job_listing_id: rec.job_listing_id,
            job_title: allJobs.find((j) => j.id === rec.job_listing_id)?.title || '未知职位',
            company: allJobs.find((j) => j.id === rec.job_listing_id)?.company || '未知公司',
            status: JobStatus.EVALUATED,
            notes: `AI评估分数: ${rec.overall_letter} (${rec.overall_score.toFixed(1)})`,
          });
          tracksCreated++;
        } catch {
          // 跟踪创建失败继续
        }
      }
      
      updateStep('track', { 
        status: 'done', 
        detail: `为 ${tracksCreated} 个推荐岗位创建了投递跟踪`,
      });

      // ===== Step 5: 生成优化简历 =====
      setCurrentStep(4);
      updateStep('resume', { status: 'running' });
      
      for (const rec of recommended.slice(0, 3)) {
        if (abortRef.current) return;
        try {
          const job = allJobs.find((j) => j.id === rec.job_listing_id);
          if (!job) continue;
          
          const keywords = rec.strengths || [];
          const optimizedResume = await window.electronAPI.generateResume({
            resumeText: cv,
            jobTitle: job.title,
            company: job.company,
            jobDescription: job.description || '',
            keywords,
          });
          
          await useResumeStore.getState().addGeneratedResume({
            user_id: currentProfile.id || 'current-user',
            job_listing_id: rec.job_listing_id,
            template_id: 'ai-generated',
            resume_content: optimizedResume,
            keywords_injected: keywords,
          });
          resumesGenerated++;
        } catch {
          // 生成失败继续
        }
      }
      
      updateStep('resume', { 
        status: 'done', 
        detail: `为 ${resumesGenerated} 个TOP岗位生成了优化简历`,
      });

      // ===== Step 6: 生成面试准备 =====
      setCurrentStep(5);
      updateStep('interview', { status: 'running' });
      
      for (const rec of recommended.slice(0, 3)) {
        if (abortRef.current) return;
        try {
          const job = allJobs.find((j) => j.id === rec.job_listing_id);
          if (!job) continue;
          
          // 生成STAR故事
          const stories = await window.electronAPI.generateSTARStories({
            resumeText: cv,
            profile: currentProfile,
            jobTitle: job.title,
            company: job.company,
            count: 2,
          });
          
          for (const story of (stories as any[])) {
            await useInterviewStore.getState().addStory(story);
            storiesGenerated++;
          }
          
          // 生成面试问题
          const questions = await window.electronAPI.generateInterviewQuestions({
            jobTitle: job.title,
            company: job.company,
            jobDescription: job.description || '',
            count: 3,
          });
          
          for (const q of (questions as any[])) {
            await useInterviewStore.getState().addQuestion({
              ...q,
              job_listing_id: rec.job_listing_id,
            });
          }
        } catch {
          // 生成失败继续
        }
      }
      
      updateStep('interview', { 
        status: 'done', 
        detail: `生成了 ${storiesGenerated} 个STAR故事和对应面试题`,
      });

      // ===== 完成 =====
      setCurrentStep(6);
      setSummary({
        jobsFound,
        jobsEvaluated,
        topJobs,
        tracksCreated,
        resumesGenerated,
        storiesGenerated,
      });

    } catch (err) {
      const stepId = steps[Math.max(0, currentStep)]?.id;
      if (stepId) {
        updateStep(stepId, { 
          status: 'error', 
          detail: (err as Error).message || '执行失败',
        });
      }
    } finally {
      setRunning(false);
    }
  };

  const getStepColor = (status: StepStatus) => {
    switch (status) {
      case 'running': return 'blue';
      case 'done': return 'green';
      case 'error': return 'red';
      default: return 'gray';
    }
  };

  const getStepIcon = (step: PipelineStep) => {
    if (step.status === 'running') return <Loader size={20} />;
    if (step.status === 'done') return <IconCheck size={20} />;
    if (step.status === 'error') return <IconX size={20} />;
    return step.icon;
  };

  return (
    <Container size="lg" py="xl">
      <Stack gap="xl">
        <Group justify="space-between">
          <div>
            <Title order={2}>
              <Group gap="sm">
                <IconRocket size={32} color="blue" />
                <span>AI 全自动求职助手</span>
              </Group>
            </Title>
            <Text c="dimmed" mt="xs">
              一键启动 AI 全流程：分析简历 → 搜索岗位 → 评估匹配 → 创建跟踪 → 生成简历 → 准备面试
            </Text>
          </div>
        </Group>

        {!profile?.selfIntro && !profile?.resumeText && (
          <Alert color="yellow" title="提示：请先完善个人资料">
            <Text size="sm" mb="sm">
              AI 需要你的简历或个人介绍才能自动工作。你也可以直接点击下方按钮，AI 会用默认信息尝试运行。
            </Text>
            <Group>
              <Button size="xs" onClick={() => navigate('/self-intro')}>填写个人情况</Button>
              <Button size="xs" variant="light" onClick={() => navigate('/resume')}>上传简历</Button>
            </Group>
          </Alert>
        )}

        <Card withBorder shadow="sm" radius="md" padding="xl">
          <Stack gap="lg">
            <Group justify="space-between">
              <Group gap="sm">
                <ThemeIcon size={48} radius="md" color="blue" variant="light">
                  <IconSparkles size={24} />
                </ThemeIcon>
                <div>
                  <Text fw={600} size="lg">一键启动</Text>
                  <Text size="sm" c="dimmed">
                    {selfIntro || resumeText
                      ? '已检测到个人资料，点击开始全自动流程'
                      : '未检测到个人资料，点击后 AI 将用默认信息运行（建议先填写）'}
                  </Text>
                </div>
              </Group>
              <Button
                size="lg"
                leftSection={<IconPlayerPlay size={20} />}
                onClick={startPipeline}
                loading={running}
                gradient={{ from: 'blue', to: 'cyan' }}
                variant="gradient"
              >
                {running ? '正在运行...' : '开始全自动流程'}
              </Button>
            </Group>

            {running && (
              <Progress
                value={((currentStep + 1) / steps.length) * 100}
                animated
                size="lg"
                radius="xl"
              />
            )}

            <Divider />

            <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
              {steps.map((step, index) => (
                <Card
                  key={step.id}
                  withBorder
                  p="md"
                  radius="md"
                  style={{
                    borderColor: step.status === 'running' ? 'var(--mantine-color-blue-4)' : 
                                 step.status === 'done' ? 'var(--mantine-color-green-4)' : 
                                 step.status === 'error' ? 'var(--mantine-color-red-4)' : undefined,
                    opacity: step.status === 'idle' ? 0.6 : 1,
                  }}
                >
                  <Stack gap="xs">
                    <Group gap="sm">
                      <ThemeIcon
                        size={36}
                        radius="md"
                        color={getStepColor(step.status)}
                        variant={step.status === 'running' ? 'light' : step.status === 'done' ? 'filled' : 'light'}
                      >
                        {getStepIcon(step)}
                      </ThemeIcon>
                      <div>
                        <Text fw={600} size="sm">{step.label}</Text>
                        <Badge size="xs" color={getStepColor(step.status)} variant="light">
                          {step.status === 'idle' ? '等待中' : 
                           step.status === 'running' ? '运行中' : 
                           step.status === 'done' ? '已完成' : '失败'}
                        </Badge>
                      </div>
                    </Group>
                    <Text size="xs" c="dimmed">{step.description}</Text>
                    {step.detail && (
                      <Text size="xs" fw={500} c={step.status === 'error' ? 'red' : 'green'}>
                        {step.detail}
                      </Text>
                    )}
                  </Stack>
                </Card>
              ))}
            </SimpleGrid>
          </Stack>
        </Card>

        {/* 结果摘要 */}
        {summary && (
          <Card withBorder shadow="sm" radius="md" padding="xl">
            <Stack gap="lg">
              <Group gap="sm">
                <ThemeIcon size={40} radius="md" color="green" variant="filled">
                  <IconCheck size={20} />
                </ThemeIcon>
                <div>
                  <Title order={3}>全流程完成！</Title>
                  <Text c="dimmed">AI 已为你完成所有求职准备工作</Text>
                </div>
              </Group>

              <SimpleGrid cols={{ base: 2, sm: 3, md: 6 }} spacing="md">
                <Paper withBorder p="md" radius="md" ta="center">
                  <Text size="xl" fw={700} c="blue">{summary.jobsFound}</Text>
                  <Text size="xs" c="dimmed">发现岗位</Text>
                </Paper>
                <Paper withBorder p="md" radius="md" ta="center">
                  <Text size="xl" fw={700} c="cyan">{summary.jobsEvaluated}</Text>
                  <Text size="xs" c="dimmed">已评估</Text>
                </Paper>
                <Paper withBorder p="md" radius="md" ta="center">
                  <Text size="xl" fw={700} c="green">{summary.topJobs}</Text>
                  <Text size="xs" c="dimmed">推荐岗位</Text>
                </Paper>
                <Paper withBorder p="md" radius="md" ta="center">
                  <Text size="xl" fw={700} c="orange">{summary.tracksCreated}</Text>
                  <Text size="xs" c="dimmed">创建跟踪</Text>
                </Paper>
                <Paper withBorder p="md" radius="md" ta="center">
                  <Text size="xl" fw={700} c="violet">{summary.resumesGenerated}</Text>
                  <Text size="xs" c="dimmed">优化简历</Text>
                </Paper>
                <Paper withBorder p="md" radius="md" ta="center">
                  <Text size="xl" fw={700} c="grape">{summary.storiesGenerated}</Text>
                  <Text size="xs" c="dimmed">STAR故事</Text>
                </Paper>
              </SimpleGrid>

              <Group justify="center" gap="md">
                <Button
                  leftSection={<IconChartBar size={16} />}
                  onClick={() => navigate('/tracker')}
                >
                  查看投递跟踪
                </Button>
                <Button
                  variant="light"
                  leftSection={<IconFileDescription size={16} />}
                  onClick={() => navigate('/resume-generator')}
                >
                  查看优化简历
                </Button>
                <Button
                  variant="light"
                  leftSection={<IconMessageCircle size={16} />}
                  onClick={() => navigate('/interview')}
                >
                  查看面试准备
                </Button>
                <Button
                  variant="outline"
                  leftSection={<IconRefresh size={16} />}
                  onClick={startPipeline}
                  loading={running}
                >
                  重新运行
                </Button>
              </Group>
            </Stack>
          </Card>
        )}
      </Stack>
    </Container>
  );
}
