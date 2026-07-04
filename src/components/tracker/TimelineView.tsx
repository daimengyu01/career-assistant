import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
  TimelineOppositeContent,
  Chip,
  Button,
} from '@mui/material';
import {
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Schedule as ScheduleIcon,
  Work as WorkIcon,
} from '@mui/icons-material';
import { ApplicationRecord } from '../../stores/useTrackerStore';
import { JobStatus } from '../../services/ai/AIServiceAdapter';

interface TimelineViewProps {
  applications: ApplicationRecord[];
  onView: (application: ApplicationRecord) => void;
}

const TimelineView: React.FC<TimelineViewProps> = ({
  applications,
  onView,
}) => {
  const getStatusColor = (status: JobStatus) => {
    const colors: { [key: string]: string } = {
      [JobStatus.DISCOVERED]: '#9e9e9e',
      [JobStatus.EVALUATED]: '#2196f3',
      [JobStatus.APPLIED]: '#ff9800',
      [JobStatus.PHONE_SCREEN]: '#9c27b0',
      [JobStatus.TECHNICAL_INTERVIEW]: '#3f51b5',
      [JobStatus.ONSITE]: '#00bcd4',
      [JobStatus.OFFER]: '#4caf50',
      [JobStatus.ACCEPTED]: '#8bc34a',
      [JobStatus.REJECTED]: '#f44336',
      [JobStatus.WITHDRAWN]: '#795548',
    };
    return colors[status] || '#9e9e9e';
  };

  const getStatusLabel = (status: JobStatus) => {
    const labels: { [key: string]: string } = {
      [JobStatus.DISCOVERED]: '已发现',
      [JobStatus.EVALUATED]: '已评估',
      [JobStatus.APPLIED]: '已投递',
      [JobStatus.PHONE_SCREEN]: '电话面试',
      [JobStatus.TECHNICAL_INTERVIEW]: '技术面试',
      [JobStatus.ONSITE]: '现场面试',
      [JobStatus.OFFER]: '收到Offer',
      [JobStatus.ACCEPTED]: '已接受',
      [JobStatus.REJECTED]: '已拒绝',
      [JobStatus.WITHDRAWN]: '已撤回',
    };
    return labels[status] || status;
  };

  const getTimelineIcon = (status: JobStatus) => {
    if (status === JobStatus.REJECTED || status === JobStatus.WITHDRAWN) {
      return <CancelIcon />;
    }
    if (status === JobStatus.ACCEPTED || status === JobStatus.OFFER) {
      return <CheckCircleIcon />;
    }
    return <WorkIcon />;
  };

  // 按时间排序
  const sortedApplications = [...applications].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        申请时间线
      </Typography>
      <Timeline position="alternate">
        {sortedApplications.map((app) => (
          <TimelineItem key={app.id}>
            <TimelineOppositeContent color="text.secondary">
              <Typography variant="body2">
                {new Date(app.updated_at).toLocaleDateString()}
              </Typography>
              <Typography variant="caption">
                {new Date(app.updated_at).toLocaleTimeString()}
              </Typography>
            </TimelineOppositeContent>
            <TimelineSeparator>
              <TimelineDot
                sx={{
                  backgroundColor: getStatusColor(app.status),
                  cursor: 'pointer',
                }}
                onClick={() => onView(app)}
              >
                {getTimelineIcon(app.status)}
              </TimelineDot>
              <TimelineConnector />
            </TimelineSeparator>
            <TimelineContent>
              <Paper
                elevation={2}
                sx={{
                  p: 2,
                  cursor: 'pointer',
                  '&:hover': {
                    backgroundColor: '#f5f5f5',
                  },
                }}
                onClick={() => onView(app)}
              >
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    mb: 1,
                  }}
                >
                  <Box>
                    <Typography variant="subtitle1" fontWeight="bold">
                      {app.job_title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {app.company}
                    </Typography>
                  </Box>
                  <Chip
                    label={getStatusLabel(app.status)}
                    size="small"
                    sx={{
                      backgroundColor: getStatusColor(app.status),
                      color: 'white',
                    }}
                  />
                </Box>
                {app.notes && (
                  <Typography variant="body2" color="text.secondary">
                    {app.notes}
                  </Typography>
                )}
                <Box sx={{ mt: 1 }}>
                  <Button size="small" onClick={() => onView(app)}>
                    查看详情
                  </Button>
                </Box>
              </Paper>
            </TimelineContent>
          </TimelineItem>
        ))}
      </Timeline>
      {sortedApplications.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Typography color="text.secondary">暂无申请记录</Typography>
        </Box>
      )}
    </Paper>
  );
};

export default TimelineView;