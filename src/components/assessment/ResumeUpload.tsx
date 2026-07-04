import React, { useState, useEffect } from 'react';
import { Container, Title, Text, Button, Group, Stack, Card, Alert, FileInput, Textarea, Badge, SimpleGrid, Loader, ThemeIcon, Divider } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { IconArrowLeft, IconArrowRight, IconUpload, IconFileText, IconCheck, IconSparkles, IconUser, IconBriefcase, IconStar, IconTarget } from '@tabler/icons-react';
import { useUserStore } from '../../stores/useUserStore';

interface ParsedProfile {
  name?: string;
  age?: number;
  major?: string;
  education?: string;
  graduationYear?: number;
  skills?: string[];
  experience?: string;
  projects?: string;
  interests?: string[];
  careerGoals?: string;
  selfIntro?: string;
  identity?: string;
}

const ResumeUpload: React.FC = () => {
  const navigate = useNavigate();
  const profile = useUserStore((s) => s.profile);
  const updateProfile = useUserStore((s) => s.updateProfile);
  const [file, setFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parsed, setParsed] = useState<ParsedProfile | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (window.electronAPI?.getResume) {
        const resume = await window.electronAPI.getResume();
        if (!mounted) return;
        if (resume) {
          const r = resume as { parsedText?: string; filename?: string };
          if (r.parsedText) setResumeText(r.parsedText);
          if (r.filename) setFile(new File([], r.filename));
        }
      }
    };
    load();
    return () => { mounted = false; };
  }, []);

  // PDF提取后自动调用AI解析
  const handleFileChange = async (file: File | null) => {
    setFile(file);
    setExtractError(null);
    setParseError(null);
    setParsed(null);
    if (!file) return;

    let text = '';

    // PDF 文件通过主进程提取文本
    if (file.name.toLowerCase().endsWith('.pdf')) {
      try {
        const filePath = (file as File & { path?: string }).path;
        if (filePath && window.electronAPI?.extractPdfText) {
          const result = await window.electronAPI.extractPdfText(filePath);
          if (result.success) {
            text = result.text;
            setResumeText(text);
          } else {
            setExtractError('无法提取 PDF 文本，请手动粘贴简历内容');
            return;
          }
        } else {
          setExtractError('无法提取 PDF 文本，请手动粘贴简历内容');
          return;
        }
      } catch (err) {
        setExtractError('PDF 提取失败：' + (err as Error).message + '，请手动粘贴');
        return;
      }
    } else {
      // txt/md 文件用 FileReader 读
      text = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsText(file);
      });
      setResumeText(text);
    }

    // 自动调用AI解析
    if (text.trim()) {
      await parseWithAI(text);
    }
  };

  const parseWithAI = async (text: string) => {
    setParsing(true);
    setParseError(null);
    setParsed(null);
    try {
      const result = await window.electronAPI.parseResume(text);
      const data = result as ParsedProfile;
      setParsed(data);

      // 自动填充用户资料
      await updateProfile({
        name: data.name || profile?.name,
        major: data.major || profile?.major,
        age: data.age || profile?.age,
        education: data.education,
        graduationYear: data.graduationYear,
        careerGoals: data.careerGoals,
        selfIntro: data.selfIntro || profile?.selfIntro,
        interests: data.interests || profile?.interests,
        resumeText: text,
      });
    } catch (err) {
      setParseError('AI 解析失败：' + (err as Error).message + '，你可以手动编辑简历内容后重试');
    } finally {
      setParsing(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      if (window.electronAPI?.saveResume) {
        await window.electronAPI.saveResume({
          fileName: file?.name,
          filePath: file?.name,
          extractedText: resumeText,
        });
      }
      await updateProfile({ resumeText });
      setSaved(true);
    } catch (err) {
      setSaveError('保存简历失败：' + (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container size="md" py="xl">
      <Stack gap="md">
        <Group justify="space-between">
          <div>
            <Title order={2}>📄 简历上传</Title>
            <Text c="dimmed" size="sm">上传简历后，AI 会自动解析并填充你的个人信息，无需手动填写。</Text>
          </div>
          <Button variant="default" leftSection={<IconArrowLeft size={16} />} onClick={() => navigate(-1)}>
            返回
          </Button>
        </Group>

        <Card withBorder shadow="sm" radius="md" padding="lg">
          <Stack gap="sm">
            <Group gap="sm">
              <Text fw={600}>上传简历文件</Text>
              <Badge color="blue" variant="light">AI 自动解析</Badge>
            </Group>
            <Text size="sm" c="dimmed">支持 txt / markdown / PDF 简历。上传后 AI 会自动提取技能、经历、兴趣等信息并填充到个人资料中。</Text>
            <FileInput
              placeholder="点击选择简历文件"
              leftSection={<IconUpload size={16} />}
              accept=".txt,.md,.pdf"
              onChange={handleFileChange}
            />
            {file && (
              <Alert icon={<IconFileText size={16} />} color="blue" variant="light">
                已选择：{file.name}
              </Alert>
            )}
            {extractError && (
              <Alert color="red" variant="light" title="提取失败">{extractError}</Alert>
            )}
          </Stack>
        </Card>

        {/* AI解析中 */}
        {parsing && (
          <Card withBorder shadow="sm" radius="md" padding="lg">
            <Group gap="sm">
              <Loader size="sm" />
              <Text fw={500}>AI 正在分析你的简历...</Text>
            </Group>
            <Text size="sm" c="dimmed" mt="xs">正在提取姓名、专业、技能、经历、兴趣等信息</Text>
          </Card>
        )}

        {/* AI解析结果 */}
        {parsed && !parsing && (
          <Card withBorder shadow="sm" radius="md" padding="lg">
            <Stack gap="sm">
              <Group gap="sm">
                <ThemeIcon size={32} radius="md" color="green" variant="light">
                  <IconSparkles size={16} />
                </ThemeIcon>
                <Text fw={600}>AI 已自动提取以下信息</Text>
              </Group>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
                {parsed.name && <Text size="sm"><strong>姓名：</strong>{parsed.name}</Text>}
                {parsed.major && <Text size="sm"><strong>专业：</strong>{parsed.major}</Text>}
                {parsed.education && <Text size="sm"><strong>学历：</strong>{parsed.education}</Text>}
                {parsed.graduationYear && <Text size="sm"><strong>毕业年份：</strong>{parsed.graduationYear}</Text>}
                {parsed.identity && <Text size="sm"><strong>身份：</strong>{parsed.identity === 'student' ? '在校学生' : parsed.identity === 'fresh_grad' ? '应届毕业生' : parsed.identity === 'experienced' ? '有工作经验' : parsed.identity}</Text>}
              </SimpleGrid>
              {parsed.skills && parsed.skills.length > 0 && (
                <div>
                  <Text size="sm" fw={500} mb={4}>技能：</Text>
                  <Group gap={4}>
                    {parsed.skills.map((s, i) => <Badge key={i} size="sm" variant="light">{s}</Badge>)}
                  </Group>
                </div>
              )}
              {parsed.interests && parsed.interests.length > 0 && (
                <div>
                  <Text size="sm" fw={500} mb={4}>兴趣方向：</Text>
                  <Group gap={4}>
                    {parsed.interests.map((s, i) => <Badge key={i} size="sm" color="blue" variant="light">{s}</Badge>)}
                  </Group>
                </div>
              )}
              {parsed.selfIntro && (
                <div>
                  <Text size="sm" fw={500} mb={4}>AI 生成的自我介绍：</Text>
                  <Text size="sm" c="dimmed">{parsed.selfIntro}</Text>
                </div>
              )}
              <Alert color="green" variant="light" icon={<IconCheck size={16} />}>
                以上信息已自动填充到你的个人资料中，你可以去"个人情况"页面查看和修改。
              </Alert>
            </Stack>
          </Card>
        )}

        {parseError && (
          <Alert color="yellow" variant="light" title="AI 解析失败">{parseError}</Alert>
        )}

        <Card withBorder shadow="sm" radius="md" padding="lg">
          <Stack gap="sm">
            <Text fw={600}>简历内容</Text>
            <Text size="sm" c="dimmed">上传后会自动填充，你也可以手动粘贴或编辑。</Text>
            <Textarea
              placeholder="粘贴你的简历内容..."
              value={resumeText}
              onChange={(e) => setResumeText(e.currentTarget.value)}
              minRows={8}
              maxRows={20}
            />
            <Group justify="space-between">
              <Button
                variant="light"
                leftSection={<IconSparkles size={16} />}
                loading={parsing}
                disabled={!resumeText.trim()}
                onClick={() => parseWithAI(resumeText)}
              >
                AI 重新解析
              </Button>
              <Button onClick={handleSave} leftSection={<IconCheck size={16} />} loading={saving} disabled={saving}>
                保存简历
              </Button>
            </Group>
            {saveError && <Alert color="red" variant="light" title="保存失败">{saveError}</Alert>}
            {saved && <Alert color="green" variant="light">简历已保存！</Alert>}
          </Stack>
        </Card>

        <Group justify="flex-end">
          <Button onClick={() => navigate('/autopilot')} rightSection={<IconArrowRight size={16} />} gradient={{ from: 'blue', to: 'cyan' }} variant="gradient">
            进入 AI 全自动流程
          </Button>
        </Group>
      </Stack>
    </Container>
  );
};

export default ResumeUpload;
