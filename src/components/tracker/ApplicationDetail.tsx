import React from 'react';
import {
  Box,
  Typography,
  Chip,
  Button,
  Paper,
  Grid,
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
  TimelineOppositeContent,
} from '@mui/material';
import {
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Schedule as ScheduleIcon,
} from '@mui/icons-material';
import { ApplicationRecord } from '../../stores/useTrackerStore';
import { JobStatus, STATUS_FLOW } from '../../services/ai/AIServiceAdapter';

interface ApplicationDetailProps {
  application: ApplicationRecord;
  onStatusChange: (id: string, newStatus: JobStatus) => void;
  onClose: () => void;
}

const ApplicationDetail: React.FC<ApplicationDetailProps> = ({
  application,
  onStatusChange,
  onClose,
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
    return <ScheduleIcon />;
  };

  const validNextStatuses = STATUS_FLOW[application.status] || [];

  return (
    <Box>
      <Grid container spacing={3}>
        <Grid item xs={12}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h5">{application.job_title}</Typography>
            <Chip
              label={getStatusLabel(application.status)}
              sx={{
                backgroundColor: getStatusColor(application.status),
                color: 'white',
                fontWeight: 'bold',
              }}
            />
          </Box>
          <Typography variant="subtitle1" color="text.secondary">
            {application.company}
          </Typography>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              基本信息
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography>
                <strong>投递时间：</strong>
                {new Date(application.created_at).toLocaleString()}
              </Typography>
              <Typography>
                <strong>最后更新：</strong>
                {new Date(application.updated_at).toLocaleString()}
              </Typography>
              {application.contact_person && (
                <Typography>
                  <strong>联系人：</strong>
                  {application.contact_person}
                </Typography>
              )}
              {application.contact_email && (
                <Typography>
                  <strong>联系邮箱：</strong>
                  {application.contact_email}
                </Typography>
              )}
              {application.follow_up_date && (
                <Typography>
                  <strong>跟进日期：</strong>
                  {new Date(application.follow_up_date).toLocaleDateString()}
                </Typography>
              )}
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              备注
            </Typography>
            <Typography>
              {application.notes || '暂无备注'}
            </Typography>
          </Paper>
        </Grid>

        {validNextStatuses.length > 0 && (
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                更新状态
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {validNextStatuses.map((status) => (
                  <Button
                    key={status}
                    variant="outlined"
                    size="small"
                    onClick={() => onStatusChange(application.id, status)}
                    sx={{
                      borderColor: getStatusColor(status),
                      color: getStatusColor(status),
                      '&:hover': {
                        backgroundColor: getStatusColor(status),
                        color: 'white',
                      },
                    }}
                  >
                    {getStatusLabel(status)}
                  </Button>
                ))}
              </Box>
            </Paper>
          </Grid>
        )}

        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              状态历史
            </Typography>
            <Timeline position="alternate">
              {application.status_history.map((entry, index) => (
                <TimelineItem key={index}>
                  <TimelineOppositeContent color="text.secondary">
                    {new Date(entry.timestamp).toLocaleString()}
                  </TimelineOppositeContent>
                  <TimelineSeparator>
                    <TimelineDot
                      sx={{
                        backgroundColor: getStatusColor(entry.status),
                      }}
                    >
                      {getTimelineIcon(entry.status)}
                    </TimelineDot>
                    {index < application.status_history.length - 1 && (
                      <TimelineConnector />
                    )}
                  </TimelineSeparator>
                  <TimelineContent>
                    <Typography variant="subtitle2">
                      {getStatusLabel(entry.status)}
                    </Typography>
                    {entry.notes && (
                      <Typography variant="body2" color="text.secondary">
                        {entry.notes}
                      </Typography>
                    )}
                  </TimelineContent>
                </TimelineItem>
              ))}
            </Timeline>
          </Paper>
        </Grid>

        <Grid item xs={12}>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <Button onClick={onClose}>关闭</Button>
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
};

export default ApplicationDetail;