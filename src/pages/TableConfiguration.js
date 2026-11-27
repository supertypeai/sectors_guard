import EmailIcon from '@mui/icons-material/Email';
import SaveIcon from '@mui/icons-material/Save';
import SettingsIcon from '@mui/icons-material/Settings';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  FormControl,
  InputLabel,
  Link,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { validationAPI } from '../services/api';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CARD_SX = { mb: 3, backgroundColor: '#1a1a2e', border: '1px solid rgba(255, 255, 255, 0.1)' };

function TableConfiguration() {
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState('');
  const [config, setConfig] = useState(null);
  const [recipients, setRecipients] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    validationAPI.getTables()
      .then((res) => setTables(res.data?.tables || []))
      .catch(() => setMessage({ severity: 'error', text: 'Failed to load tables' }));
  }, []);

  useEffect(() => {
    if (!selectedTable) return;
    setLoading(true);
    setMessage(null);
    validationAPI.getTableConfig(selectedTable)
      .then((res) => {
        const cfg = res.data || {};
        const emails = cfg.email_recipients || [];
        setConfig(cfg);
        setRecipients(Array.isArray(emails) ? emails.join(', ') : emails);
      })
      .catch(() => setMessage({ severity: 'error', text: 'Failed to load table configuration' }))
      .finally(() => setLoading(false));
  }, [selectedTable]);

  const emails = recipients.split(',').map((s) => s.trim()).filter(Boolean);
  const invalid = emails.filter((e) => !EMAIL.test(e));

  const save = async () => {
    setSaving(true);
    try {
      await validationAPI.saveTableConfig(selectedTable, {
        validation_rules: config?.rules || config?.config_data || config?.validation_rules || {},
        validation_types: config?.validation_types || config?.types || [],
        error_threshold: config?.error_threshold,
        email_recipients: emails,
        enabled: true,
      });
      setMessage({ severity: 'success', text: 'Recipients saved' });
    } catch (_) {
      setMessage({ severity: 'error', text: 'Failed to save configuration' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto' }}>
      <Typography variant="h4" gutterBottom sx={{ color: '#ffffff', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 2 }}>
        <SettingsIcon sx={{ fontSize: 40 }} />
        Email Recipients
      </Typography>
      <Alert severity="info" sx={{ mb: 3 }}>
        Thresholds and check settings moved to{' '}
        <Link component={RouterLink} to="/guard">Guard → Settings</Link>, where every change is recorded.
      </Alert>

      <Card sx={CARD_SX}>
        <CardContent>
          <FormControl fullWidth sx={{ mb: 3 }}>
            <InputLabel>Table</InputLabel>
            <Select value={selectedTable} label="Table" onChange={(e) => setSelectedTable(e.target.value)}>
              {tables.map((t) => <MenuItem key={t.name} value={t.name}>{t.name}</MenuItem>)}
            </Select>
          </FormControl>

          {loading && <CircularProgress size={20} />}

          {selectedTable && !loading && (
            <>
              <TextField
                fullWidth
                label="Email recipients"
                value={recipients}
                onChange={(e) => setRecipients(e.target.value)}
                error={invalid.length > 0}
                helperText={invalid.length ? `Invalid: ${invalid.join(', ')}` : 'Comma-separated'}
                InputProps={{ startAdornment: <EmailIcon sx={{ color: '#3b82f6', mr: 1 }} /> }}
                sx={{ mb: 2 }}
              />
              <Button variant="contained" startIcon={saving ? <CircularProgress size={16} /> : <SaveIcon />}
                disabled={saving || invalid.length > 0} onClick={save}>
                Save
              </Button>
            </>
          )}

          {message && <Alert severity={message.severity} sx={{ mt: 2 }} onClose={() => setMessage(null)}>{message.text}</Alert>}
        </CardContent>
      </Card>
    </Box>
  );
}

export default TableConfiguration;
