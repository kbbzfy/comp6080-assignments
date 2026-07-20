import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

export function LandingPage() {
  return (
    <Box sx={{ display: 'grid', placeItems: 'center', minHeight: { xs: 'calc(100vh - 120px)', sm: 'calc(100vh - 160px)' } }}>
      <Paper
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: 560,
          p: { xs: 2.5, sm: 4 },
          border: 1,
          borderColor: 'divider',
          borderRadius: 3,
        }}
      >
        <Stack spacing={2.5}>
          <Stack spacing={0.5}>
            <Typography variant="h4" sx={{ fontWeight: 800 }}>
              Welcome to Presto
            </Typography>
            <Typography color="text.secondary">
              A lightweight, enjoyable online presentation editor.
            </Typography>
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <Button component={RouterLink} to="/login" variant="contained" size="large" fullWidth>
              Go to Login
            </Button>
            <Button component={RouterLink} to="/register" variant="outlined" size="large" fullWidth>
              Go to Register
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
}

