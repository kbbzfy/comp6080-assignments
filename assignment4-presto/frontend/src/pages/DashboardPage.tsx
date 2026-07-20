import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getStore, normalizeStore, setStore } from '../api/store';
import { useAuth } from '../contexts/auth';
import { useToast } from '../contexts/toast';
import type { Presentation } from '../types/presentation';

export function DashboardPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const { showError } = useToast();
  const [loading, setLoading] = useState(true);
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newThumbnail, setNewThumbnail] = useState('');

  useEffect(() => {
    if (!token) return;

    const load = async () => {
      setLoading(true);
      try {
        const store = normalizeStore(await getStore(token));
        setPresentations(store.presentations);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to load presentations.';
        showError(message);
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [token, showError]);

  const sortedPresentations = useMemo(
    () => [...presentations].sort((a, b) => a.name.localeCompare(b.name)),
    [presentations],
  );

  const savePresentations = async (nextPresentations: Presentation[]) => {
    if (!token) return;
    await setStore(token, { presentations: nextPresentations });
    setPresentations(nextPresentations);
  };

  const handleCreate = async () => {
    if (!newName.trim()) {
      showError('Presentation name cannot be empty.');
      return;
    }
    const newPresentation: Presentation = {
      id: crypto.randomUUID(),
      name: newName.trim(),
      description: newDescription.trim(),
      thumbnail: newThumbnail.trim(),
      slides: [
        {
          id: crypto.randomUUID(),
          elements: [],
        },
      ],
    };
    try {
      await savePresentations([...presentations, newPresentation]);
      setCreateOpen(false);
      setNewName('');
      setNewDescription('');
      setNewThumbnail('');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create presentation.';
      showError(message);
    }
  };

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          Dashboard
        </Typography>
        <Typography color="text.secondary">Manage your presentations. Click a card to edit.</Typography>
      </Box>

      <Card variant="outlined">
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} justifyContent="space-between">
            <Typography sx={{ fontWeight: 700 }}>Create a new presentation</Typography>
            <Button variant="contained" onClick={() => setCreateOpen(true)}>
              New presentation
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Grid container spacing={2}>
        {sortedPresentations.map((presentation) => (
          <Grid size={{ xs: 12, sm: 6, md: 4 }} key={presentation.id}>
            <Card variant="outlined" sx={{ minWidth: 100 }}>
              <CardActionArea onClick={() => navigate(`/presentation/${presentation.id}/1`)}>
                <Box sx={{ aspectRatio: '2 / 1', bgcolor: '#f2f2f2', overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
                  {presentation.thumbnail ? (
                    <Box component="img" src={presentation.thumbnail} alt={`${presentation.name} thumbnail`} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <Stack alignItems="center" color="text.secondary">
                      <AddPhotoAlternateOutlinedIcon />
                      <Typography variant="caption">No thumbnail</Typography>
                    </Stack>
                  )}
                </Box>
                <CardContent>
                  <Typography fontWeight={700}>{presentation.name}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ minHeight: 40 }}>
                    {presentation.description}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Slides: {presentation.slides.length}
                  </Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>

      {!loading && sortedPresentations.length === 0 ? (
        <Typography color="text.secondary">No presentations yet. Create one to get started.</Typography>
      ) : null}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Create presentation</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField label="Name" value={newName} onChange={(e) => setNewName(e.target.value)} fullWidth />
            <TextField label="Description" value={newDescription} onChange={(e) => setNewDescription(e.target.value)} fullWidth multiline minRows={2} />
            <TextField label="Thumbnail URL (optional)" value={newThumbnail} onChange={(e) => setNewThumbnail(e.target.value)} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

