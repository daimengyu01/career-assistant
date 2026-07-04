import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Card,
  CardContent,
  Chip,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  Visibility as ViewIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { ApplicationRecord } from '../../stores/useTrackerStore';
import { JobStatus } from '../../services/ai/AIServiceAdapter';

interface KanbanViewProps {
  applications: ApplicationRecord[];
  onStatusChange: (id: string, newStatus: JobStatus) => void;
  onView: (application: ApplicationRecord) => void;
  onEdit: (application: ApplicationRecord) => void;
  onDelete: (id: string) => void;
}

const KanbanView: React.FC<KanbanViewProps> = ({
  applications,
  onStatusChange,
  onView,
  onEdit,
  onDelete,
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

  const mainStatuses = [
    JobStatus.DISCOVERED,
    JobStatus.EVALUATED,
    JobStatus.APPLIED,
    JobStatus.PHONE_SCREEN,
    JobStatus.TECHNICAL_INTERVIEW,
    JobStatus.ONSITE,
    JobStatus.OFFER,
  ];

  const groupedApplications = mainStatuses.reduce((acc, status) => {
    acc[status] = applications.filter((app) => app.status === status);
    return acc;
  }, {} as { [key: string]: ApplicationRecord[] });

  return (
    <Box
      sx={{
        display: 'flex',
        gap: 2,
        overflowX: 'auto',
        pb: 2,
      }}
    >
      {mainStatuses.map((status) => (
        <Paper
          key={status}
          sx={{
            minWidth: 280,
            maxHeight: '70vh',
            overflow: 'auto',
            backgroundColor: '#f5f5f5',
          }}
        >
          <Box
            sx={{
              p: 1,
              backgroundColor: getStatusColor(status),
              color: 'white',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Typography variant="subtitle2" fontWeight="bold">
              {getStatusLabel(status)}
            </Typography>
            <Chip
              label={groupedApplications[status]?.length || 0}
              size="small"
              sx={{ backgroundColor: 'rgba(255,255,255,0.3)' }}
            />
          </Box>
          <Box sx={{ p: 1 }}>
            {groupedApplications[status]?.map((app) => (
              <Card key={app.id} sx={{ mb: 1, cursor: 'pointer' }}>
                <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                    }}
                  >
                    <Box>
                      <Typography variant="subtitle2" noWrap>
                        {app.job_title}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {app.company}
                      </Typography>
                    </Box>
                    <Box>
                      <Tooltip title="查看">
                        <IconButton size="small" onClick={() => onView(app)}>
                          <ViewIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="编辑">
                        <IconButton size="small" onClick={() => onEdit(app)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="删除">
                        <IconButton size="small" onClick={() => onDelete(app.id)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Box>
                  {app.notes && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        mt: 0.5,
                      }}
                    >
                      {app.notes}
                    </Typography>
                  )}
                </CardContent>
              </Card>
            ))}
            {(!groupedApplications[status] || groupedApplications[status].length === 0) && (
              <Box
                sx={{
                  p: 2,
                  textAlign: 'center',
                  color: 'text.secondary',
                }}
              >
                <Typography variant="body2">暂无申请</Typography>
              </Box>
            )}
          </Box>
        </Paper>
      ))}
    </Box>
  );
};

export default KanbanView;