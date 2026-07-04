import React, { useState, useEffect } from 'react';
import {
  Box,
  Tabs,
  Tab,
  Paper,
  Typography,
  Button,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Grid,
  Card,
  CardContent,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Tooltip,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  FilterList as FilterIcon,
  GetApp as ExportIcon,
  Timeline as TimelineIcon,
  ViewKanban as KanbanIcon,
  TableChart as ListIcon,
} from '@mui/icons-material';
import { useTrackerStore, ApplicationRecord } from '../../stores/useTrackerStore';
import { JobStatus, STATUS_FLOW } from '../../services/ai/AIServiceAdapter';
import ApplicationDetail from './ApplicationDetail';
import ApplicationForm from './ApplicationForm';
import KanbanView from './KanbanView';
import TimelineView from './TimelineView';
import StatsDashboard from './StatsDashboard';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`tracker-tabpanel-${index}`}
      aria-labelledby={`tracker-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

const ApplicationTracker: React.FC = () => {
  const {
    applications,
    currentApplication,
    viewMode,
    filters,
    setApplications,
    addApplication,
    updateApplication,
    deleteApplication,
    setCurrentApplication,
    updateStatus,
    getValidNextStatuses,
    setViewMode,
    setFilters,
    clearFilters,
    getFilteredApplications,
    loadFromBackend,
    getStats,
    exportToCSV,
  } = useTrackerStore();

  const [tabValue, setTabValue] = useState(0);
  const [openForm, setOpenForm] = useState(false);
  const [editingApplication, setEditingApplication] = useState<ApplicationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  useEffect(() => {
    loadFromBackend();
  }, [loadFromBackend]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleAddApplication = () => {
    setEditingApplication(null);
    setOpenForm(true);
  };

  const handleEditApplication = (application: ApplicationRecord) => {
    setEditingApplication(application);
    setOpenForm(true);
  };

  const handleDeleteApplication = async (id: string) => {
    if (window.confirm('确定要删除这条申请记录吗？')) {
      try {
        deleteApplication(id);
      } catch (err) {
        setError('删除失败');
      }
    }
  };

  const handleSaveApplication = (data: any) => {
    try {
      if (editingApplication) {
        updateApplication(editingApplication.id, data);
      } else {
        addApplication(data);
      }
      setOpenForm(false);
      setEditingApplication(null);
    } catch (err) {
      setError('保存失败');
    }
  };

  const handleStatusChange = (id: string, newStatus: JobStatus) => {
    try {
      updateStatus(id, newStatus);
    } catch (err) {
      setError('状态更新失败');
    }
  };

  const handleExportCSV = () => {
    try {
      const csv = exportToCSV();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `applications_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
    } catch (err) {
      setError('导出失败');
    }
  };

  const handleFilterChange = (key: string, value: any) => {
    setFilters({ [key]: value });
  };

  const filteredApplications = getFilteredApplications();
  const stats = getStats();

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

  return (
    <Box sx={{ width: '100%' }}>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
        <Tabs value={tabValue} onChange={handleTabChange} aria-label="tracker tabs">
          <Tab label="申请列表" />
          <Tab label="统计仪表板" />
        </Tabs>
      </Box>

      <TabPanel value={tabValue} index={0}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleAddApplication}
            >
              添加申请
            </Button>
            <Button
              variant="outlined"
              startIcon={<ExportIcon />}
              onClick={handleExportCSV}
            >
              导出CSV
            </Button>
          </Box>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title="列表视图">
              <IconButton
                color={viewMode === 'list' ? 'primary' : 'default'}
                onClick={() => setViewMode('list')}
              >
                <ListIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="看板视图">
              <IconButton
                color={viewMode === 'kanban' ? 'primary' : 'default'}
                onClick={() => setViewMode('kanban')}
              >
                <KanbanIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="时间线视图">
              <IconButton
                color={viewMode === 'timeline' ? 'primary' : 'default'}
                onClick={() => setViewMode('timeline')}
              >
                <TimelineIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        {/* 筛选器 */}
        <Paper sx={{ p: 2, mb: 2 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={3}>
              <FormControl fullWidth size="small">
                <InputLabel>状态</InputLabel>
                <Select
                  value={filters.status || ''}
                  onChange={(e) => handleFilterChange('status', e.target.value || undefined)}
                  label="状态"
                >
                  <MenuItem value="">全部</MenuItem>
                  {Object.values(JobStatus).map((status) => (
                    <MenuItem key={status} value={status}>
                      {getStatusLabel(status)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                fullWidth
                size="small"
                label="公司"
                value={filters.company || ''}
                onChange={(e) => handleFilterChange('company', e.target.value || undefined)}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <Button
                variant="outlined"
                startIcon={<FilterIcon />}
                onClick={clearFilters}
              >
                清除筛选
              </Button>
            </Grid>
          </Grid>
        </Paper>

        {/* 视图内容 */}
        {viewMode === 'list' && (
          <Paper>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>职位</TableCell>
                    <TableCell>公司</TableCell>
                    <TableCell>状态</TableCell>
                    <TableCell>投递时间</TableCell>
                    <TableCell>最后更新</TableCell>
                    <TableCell>操作</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredApplications
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((app) => (
                      <TableRow key={app.id}>
                        <TableCell>{app.job_title}</TableCell>
                        <TableCell>{app.company}</TableCell>
                        <TableCell>
                          <Chip
                            label={getStatusLabel(app.status)}
                            size="small"
                            sx={{
                              backgroundColor: getStatusColor(app.status),
                              color: 'white',
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          {new Date(app.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          {new Date(app.updated_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <Tooltip title="查看详情">
                            <IconButton
                              size="small"
                              onClick={() => setCurrentApplication(app)}
                            >
                              <ViewIcon />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="编辑">
                            <IconButton
                              size="small"
                              onClick={() => handleEditApplication(app)}
                            >
                              <EditIcon />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="删除">
                            <IconButton
                              size="small"
                              onClick={() => handleDeleteApplication(app.id)}
                            >
                              <DeleteIcon />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              rowsPerPageOptions={[5, 10, 25]}
              component="div"
              count={filteredApplications.length}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
            />
          </Paper>
        )}

        {viewMode === 'kanban' && (
          <KanbanView
            applications={filteredApplications}
            onStatusChange={handleStatusChange}
            onView={setCurrentApplication}
            onEdit={handleEditApplication}
            onDelete={handleDeleteApplication}
          />
        )}

        {viewMode === 'timeline' && (
          <TimelineView
            applications={filteredApplications}
            onView={setCurrentApplication}
          />
        )}
      </TabPanel>

      <TabPanel value={tabValue} index={1}>
        <StatsDashboard stats={stats} />
      </TabPanel>

      {/* 申请表单对话框 */}
      <Dialog
        open={openForm}
        onClose={() => setOpenForm(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {editingApplication ? '编辑申请' : '添加申请'}
        </DialogTitle>
        <DialogContent>
          <ApplicationForm
            application={editingApplication}
            onSave={handleSaveApplication}
            onCancel={() => setOpenForm(false)}
          />
        </DialogContent>
      </Dialog>

      {/* 申请详情对话框 */}
      <Dialog
        open={!!currentApplication}
        onClose={() => setCurrentApplication(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>申请详情</DialogTitle>
        <DialogContent>
          {currentApplication && (
            <ApplicationDetail
              application={currentApplication}
              onStatusChange={handleStatusChange}
              onClose={() => setCurrentApplication(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default ApplicationTracker;