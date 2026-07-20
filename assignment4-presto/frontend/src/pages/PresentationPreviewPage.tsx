import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, IconButton, Stack, Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import SyntaxHighlighter from 'react-syntax-highlighter';
import { atomOneLight } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import { useNavigate, useParams } from 'react-router-dom';
import { getStore, normalizeStore } from '../api/store';
import { useAuth } from '../contexts/auth';
import { useToast } from '../contexts/toast';
import type { CodeElement, ImageElement, Presentation, TextElement, VideoElement } from '../types/presentation';
import { backgroundToSx, resolveSlideBackground } from '../utils/slideStyle';

export function PresentationPreviewPage() {
  const { token } = useAuth();
  const { showError } = useToast();
  const navigate = useNavigate();
  const { presentationId, slideNumber } = useParams();
  const [presentations, setPresentations] = useState<Presentation[]>([]);

  useEffect(() => {
    if (!token) return;
    const load = async () => {
      try {
        const store = normalizeStore(await getStore(token));
        setPresentations(store.presentations);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to load presentation.';
        showError(message);
      }
    };
    void load();
  }, [token, showError]);

  const currentPresentation = useMemo(
    () => presentations.find((item) => item.id === presentationId),
    [presentations, presentationId],
  );
  const currentSlideNumber = Number(slideNumber || '1');
  const currentSlide = currentPresentation?.slides[currentSlideNumber - 1];
  const textElements = (currentSlide?.elements ?? []).filter((element): element is TextElement => element.type === 'text');
  const imageElements = (currentSlide?.elements ?? []).filter((element): element is ImageElement => element.type === 'image');
  const videoElements = (currentSlide?.elements ?? []).filter((element): element is VideoElement => element.type === 'video');
  const codeElements = (currentSlide?.elements ?? []).filter((element): element is CodeElement => element.type === 'code');
  const isFirstSlide = currentSlideNumber <= 1;
  const isLastSlide = Boolean(currentPresentation && currentSlideNumber >= currentPresentation.slides.length);
  const activeBackground = resolveSlideBackground(currentSlide?.background, currentPresentation?.defaultBackground);
  const activeBackgroundSx = backgroundToSx(activeBackground);

  const navigateToSlide = (target: number) => {
    if (!currentPresentation) return;
    const clamped = Math.max(1, Math.min(target, currentPresentation.slides.length));
    navigate(`/preview/${currentPresentation.id}/${clamped}`);
  };

  useEffect(() => {
    if (!currentPresentation) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' && !isFirstSlide) navigateToSlide(currentSlideNumber - 1);
      if (event.key === 'ArrowRight' && !isLastSlide) navigateToSlide(currentSlideNumber + 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPresentation, currentSlideNumber, isFirstSlide, isLastSlide]);

  if (!currentPresentation) {
    return <Typography sx={{ p: 3 }}>Presentation not found</Typography>;
  }

  return (
    <Box sx={{ width: '100vw', height: '100vh', p: 2, bgcolor: '#f5f5f5' }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Typography fontWeight={700}>{currentPresentation.name}</Typography>
        <Stack direction="row">
          <IconButton disabled={isFirstSlide} onClick={() => navigateToSlide(currentSlideNumber - 1)} aria-label="previous slide">
            <ChevronLeftIcon />
          </IconButton>
          <IconButton disabled={isLastSlide} onClick={() => navigateToSlide(currentSlideNumber + 1)} aria-label="next slide">
            <ChevronRightIcon />
          </IconButton>
        </Stack>
      </Stack>
      <Box
        key={currentSlideNumber}
        sx={{
          width: '100%',
          height: 'calc(100% - 48px)',
          position: 'relative',
          borderRadius: 1,
          overflow: 'hidden',
          ...activeBackgroundSx,
          animation: 'fadeIn 250ms ease',
          '@keyframes fadeIn': {
            from: { opacity: 0.7 },
            to: { opacity: 1 },
          },
        }}
      >
        {textElements.map((element) => (
          <Box key={element.id} sx={{ position: 'absolute', left: `${element.x}%`, top: `${element.y}%`, width: `${element.width}%`, height: `${element.height}%`, overflow: 'auto', p: 1, whiteSpace: 'pre-wrap', color: element.color, fontSize: `${element.fontSizeEm}em`, fontFamily: currentPresentation.fontFamily || 'Arial', zIndex: element.zIndex, textAlign: 'left' }}>
            {element.text}
          </Box>
        ))}
        {imageElements.map((element) => (
          <Box key={element.id} sx={{ position: 'absolute', left: `${element.x}%`, top: `${element.y}%`, width: `${element.width}%`, height: `${element.height}%`, zIndex: element.zIndex, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <Box component="img" src={element.src} alt={element.alt} sx={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </Box>
        ))}
        {videoElements.map((element) => (
          <Box key={element.id} sx={{ position: 'absolute', left: `${element.x}%`, top: `${element.y}%`, width: `${element.width}%`, height: `${element.height}%`, zIndex: element.zIndex, overflow: 'hidden' }}>
            <Box component="iframe" src={element.autoplay ? `${element.src}${element.src.includes('?') ? '&' : '?'}autoplay=1` : element.src} title="preview video" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen sx={{ width: '100%', height: '100%', border: 0 }} />
          </Box>
        ))}
        {codeElements.map((element) => (
          <Box key={element.id} sx={{ position: 'absolute', left: `${element.x}%`, top: `${element.y}%`, width: `${element.width}%`, height: `${element.height}%`, zIndex: element.zIndex, overflow: 'auto' }}>
            <SyntaxHighlighter language={element.language} style={atomOneLight} customStyle={{ margin: 0, minHeight: '100%', fontSize: `${element.fontSizeEm}em`, fontFamily: 'monospace' }}>
              {element.code}
            </SyntaxHighlighter>
          </Box>
        ))}
        <Typography sx={{ position: 'absolute', left: 8, bottom: 8 }} variant="caption" color="text.secondary">
          {currentSlideNumber}
        </Typography>
      </Box>
    </Box>
  );
}

