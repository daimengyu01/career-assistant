import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  Card,
  CardContent,
  LinearProgress,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  Work as WorkIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
} from '@mui/icons-material';

interface StatsDashboardProps {
  stats: {
    total: number;
    byStatus: { [key: string]: number };
    averageTimeInPipeline: number;
    conversionRate: number;
  };
}

const StatsDashboard: React.FC<StatsDashboardProps> = ({ stats }) => {
  const getStatusLabel = (status: string) => {
    const labels: { [key: string]: string } = {
      discovered: '已发现',
      evaluated: '已评估',
      applied: '已投递',
      phone_screen: '电话面试',
      technical_interview: '技术面试',
      onsite: '现场面试',
      offer: '收到Offer',
      accepted: '已接受',
      rejected: '已拒绝',
      withdrawn: '已撤回',
    };
    return labels[status] || status;
  };

  const getStatusColor = (status: string) => {
    const colors: { [key: string]: string } = {
      discovered: '#9e9e9e',
      evaluated: '#2196f3',
      applied: '#ff9800',
      phone_screen: '#9c27b0',
      technical_interview: '#3f51b5',
      onsite: '#00bcd4',
      offer: '#4caf50',
      accepted: '#8bc34a',
      rejected: '#f44336',
      withdrawn: '#795548',
    };
    return colors[status] || '#9e9e9e';
  };

  const mainStatuses = [
    'discovered',
    'evaluated',
    'applied',
    'phone_screen',
    'technical_interview',
    'onsite',
    'offer',
  ];

  return (
    <Box>
      <Grid container spacing={3}>
        {/* 概览卡片 */}
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <WorkIcon sx={{ mr: 1, color: '#2196f3' }} />
                <Typography variant="h6">总申请数</Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold">
                {stats.total}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <CheckCircleIcon sx={{ mr: 1, color: '#4caf50' }} />
                <Typography variant="h6">收到Offer</Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold">
                {stats.byStatus['offer'] || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <TrendingUpIcon sx={{ mr: 1, color: '#ff9800' }} />
                <Typography variant="h6">转化率</Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold">
                {stats.conversionRate.toFixed(1)}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <CancelIcon sx={{ mr: 1, color: '#f44336' }} />
                <Typography variant="h6">平均周期</Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold">
                {stats.averageTimeInPipeline.toFixed(0)}天
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* 状态分布 */}
        <Grid item xs={12}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              申请状态分布
            </Typography>
            <Grid container spacing={2}>
              {mainStatuses.map((status) => {
                const count = stats.byStatus[status] || 0;
                const percentage = stats.total > 0 ? (count / stats.total) * 100 : 0;

                return (
                  <Grid item xs={12} sm={6} md={4} key={status}>
                    <Box sx={{ mb: 2 }}>
                      <Box
                        sx={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          mb: 0.5,
                        }}
                      >
                        <Typography variant="body2">
                          {getStatusLabel(status)}
                        </Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {count}
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={percentage}
                        sx={{
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: '#e0e0e0',
                          '& .MuiLinearProgress-bar': {
                            backgroundColor: getStatusColor(status),
                          },
                        }}
                      />
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ mt: 0.5 }}
                      >
                        {percentage.toFixed(1)}%
                      </Typography>
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
          </Paper>
        </Grid>

        {/* 流失分析 */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              流失分析
            </Typography>
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" color="text.secondary">
                被拒绝数量
              </Typography>
              <Typography variant="h4" color="#f44336">
                {stats.byStatus['rejected'] || 0}
              </Typography>
            </Box>
            <Box>
              <Typography variant="body2" color="text.secondary">
                主动撤回数量
              </Typography>
              <Typography variant="h4" color="#795548">
                {stats.byStatus['withdrawn'] || 0}
              </Typography>
            </Box>
          </Paper>
        </Grid>

        {/* 面试进展 */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              面试进展
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={4}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="#9c27b0">
                    {stats.byStatus['phone_screen'] || 0}
                  </Typography>
                  <Typography variant="caption">电话面试</Typography>
                </Box>
              </Grid>
              <Grid item xs={4}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="#3f51b5">
                    {stats.byStatus['technical_interview'] || 0}
                  </Typography>
                  <Typography variant="caption">技术面试</Typography>
                </Box>
              </Grid>
              <Grid item xs={4}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="#00bcd4">
                    {stats.byStatus['onsite'] || 0}
                  </Typography>
                  <Typography variant="caption">现场面试</Typography>
                </Box>
              </Grid>
            </Grid>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default StatsDashboard;