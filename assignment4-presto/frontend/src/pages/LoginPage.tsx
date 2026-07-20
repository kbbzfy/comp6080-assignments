import { Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/auth';
import { useToast } from '../contexts/toast';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, login } = useAuth();
  const { showError } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const submit = async () => {
    if (submitting) return;
    if (!email.trim() || !password) {
      showError('Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login({
        email: email.trim(),
        password,
      });

      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(from || '/dashboard', { replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Login failed. Please try again.';
      showError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{
        maxWidth: 520,
        mx: 'auto',
        p: { xs: 2.5, sm: 4 },
        border: 1,
        borderColor: 'divider',
        borderRadius: 3,
      }}
    >
      <Stack spacing={2.5}>
        <Stack spacing={0.5}>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            Login
          </Typography>
          <Typography color="text.secondary">Sign in to access your dashboard.</Typography>
        </Stack>

        <Stack spacing={2}>
          <TextField
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            fullWidth
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
          />
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            fullWidth
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
          />
          <Button variant="contained" size="large" onClick={submit} disabled={submitting}>
            {submitting ? 'Signing in…' : 'Login'}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}

