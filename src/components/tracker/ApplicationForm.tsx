import React, { useState, useEffect } from 'react';
import {
  Box,
  TextField,
  Button,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { ApplicationRecord } from '../../stores/useTrackerStore';
import { JobStatus } from '../../services/ai/AIServiceAdapter';

interface ApplicationFormProps {
  application?: ApplicationRecord | null;
  onSave: (data: any) => void;
  onCancel: () => void;
}

const ApplicationForm: React.FC<ApplicationFormProps> = ({
  application,
  onSave,
  onCancel,
}) => {
  const [formData, setFormData] = useState({
    job_title: '',
    company: '',
    status: JobStatus.DISCOVERED as JobStatus,
    notes: '',
    contact_person: '',
    contact_email: '',
    follow_up_date: '',
  });

  useEffect(() => {
    if (application) {
      setFormData({
        job_title: application.job_title,
        company: application.company,
        status: application.status,
        notes: application.notes || '',
        contact_person: application.contact_person || '',
        contact_email: application.contact_email || '',
        follow_up_date: application.follow_up_date || '',
      });
    }
  }, [application]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | { name?: string; value: unknown }>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name as string]: value,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2 }}>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            required
            label="职位名称"
            name="job_title"
            value={formData.job_title}
            onChange={handleChange}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            required
            label="公司名称"
            name="company"
            value={formData.company}
            onChange={handleChange}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <FormControl fullWidth>
            <InputLabel>状态</InputLabel>
            <Select
              name="status"
              value={formData.status}
              onChange={handleChange}
              label="状态"
            >
              {Object.values(JobStatus).map((status) => (
                <MenuItem key={status} value={status}>
                  {status}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="跟进日期"
            name="follow_up_date"
            type="date"
            value={formData.follow_up_date}
            onChange={handleChange}
            InputLabelProps={{ shrink: true }}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="联系人"
            name="contact_person"
            value={formData.contact_person}
            onChange={handleChange}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="联系邮箱"
            name="contact_email"
            type="email"
            value={formData.contact_email}
            onChange={handleChange}
          />
        </Grid>
        <Grid item xs={12}>
          <TextField
            fullWidth
            multiline
            rows={4}
            label="备注"
            name="notes"
            value={formData.notes}
            onChange={handleChange}
          />
        </Grid>
        <Grid item xs={12}>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <Button onClick={onCancel}>取消</Button>
            <Button type="submit" variant="contained">
              {application ? '更新' : '添加'}
            </Button>
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
};

export default ApplicationForm;