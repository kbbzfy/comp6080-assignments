import { Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/auth';
import { useToast } from '../contexts/toast';

export function RegisterPage() {
  const navigate = useNavigate();
  const { isAuthenticated, register } = useAuth();
  const { showError } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const submit = async () => {
    if (submitting) return;
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      showError('Please complete name, email, and password fields.');
      return;
    }
    if (password !== confirmPassword) {
      showError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate('/dashboard', { replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Registration failed. Please try again.';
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
            Register
          </Typography>
          <Typography color="text.secondary">After creating an account, you’ll be taken to your dashboard.</Typography>
        </Stack>

        <Stack spacing={2}>
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            fullWidth
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
          />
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
            autoComplete="new-password"
            fullWidth
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
          />
          <TextField
            label="Confirm Password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            fullWidth
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
          />
          <Button variant="contained" size="large" onClick={submit} disabled={submitting}>
            {submitting ? 'Creating account…' : 'Register'}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}

