import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import EditIcon from '@mui/icons-material/Edit';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import SyntaxHighlighter from 'react-syntax-highlighter';
import { atomOneLight } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import { useNavigate, useParams } from 'react-router-dom';
import { getStore, normalizeStore, setStore } from '../api/store';
import { useAuth } from '../contexts/auth';
import { useToast } from '../contexts/toast';
import { useSlideElementTransform } from '../hooks/useSlideElementTransform';
import type { BackgroundStyle, CodeElement, ImageElement, Presentation, Slide, TextElement, VideoElement } from '../types/presentation';
import { clampPercent } from '../utils/slideElementBounds';
import { backgroundToSx, resolveSlideBackground } from '../utils/slideStyle';

type TextFormState = {
  width: string;
  height: string;
  x: string;
  y: string;
  text: string;
  fontSizeEm: string;
  color: string;
};

type ImageFormState = {
  width: string;
  height: string;
  x: string;
  y: string;
  src: string;
  alt: string;
};

type VideoFormState = {
  width: string;
  height: string;
  x: string;
  y: string;
  src: string;
  autoplay: boolean;
};

type CodeFormState = {
  width: string;
  height: string;
  x: string;
  y: string;
  code: string;
  fontSizeEm: string;
};

type BackgroundFormState = {
  defaultType: BackgroundStyle['type'];
  defaultColor: string;
  defaultColorA: string;
  defaultColorB: string;
  defaultDirection: 'to right' | 'to bottom';
  defaultImageUrl: string;
  slideType: BackgroundStyle['type'];
  slideColor: string;
  slideColorA: string;
  slideColorB: string;
  slideDirection: 'to right' | 'to bottom';
  slideImageUrl: string;
};

const defaultTextForm: TextFormState = {
  width: '40',
  height: '20',
  x: '0',
  y: '0',
  text: '',
  fontSizeEm: '1',
  color: '#000000',
};

const defaultImageForm: ImageFormState = {
  width: '40',
  height: '30',
  x: '0',
  y: '0',
  src: '',
  alt: '',
};

const defaultVideoForm: VideoFormState = {
  width: '50',
  height: '35',
  x: '0',
  y: '0',
  src: '',
  autoplay: false,
};

const defaultCodeForm: CodeFormState = {
  width: '45',
  height: '30',
  x: '0',
  y: '0',
  code: '',
  fontSizeEm: '0.9',
};

const defaultBackgroundForm: BackgroundFormState = {
  defaultType: 'solid',
  defaultColor: '#ffffff',
  defaultColorA: '#ffffff',
  defaultColorB: '#f0f0f0',
  defaultDirection: 'to right',
  defaultImageUrl: '',
  slideType: 'solid',
  slideColor: '#ffffff',
  slideColorA: '#ffffff',
  slideColorB: '#f0f0f0',
  slideDirection: 'to right',
  slideImageUrl: '',
};

const detectCodeLanguage = (code: string): CodeElement['language'] => {
  const source = code.toLowerCase();
  if (source.includes('def ') || source.includes('import ') || source.includes('print(') || source.includes('elif ')) {
    return 'python';
  }
  if (source.includes('#include') || source.includes('printf(') || source.includes('scanf(') || source.includes('int main(')) {
    return 'c';
  }
  return 'javascript';
};

const normalizeYouTubeEmbedUrl = (raw: string): string | null => {
  if (!raw.trim()) return null;
  try {
    const url = new URL(raw.trim());
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (url.pathname.startsWith('/embed/')) {
        const id = url.pathname.split('/')[2];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
      if (url.pathname === '/watch') {
        const id = url.searchParams.get('v');
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
      if (url.pathname.startsWith('/shorts/')) {
        const id = url.pathname.split('/')[2];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
    }

    if (host === 'youtu.be') {
      const id = url.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }

    return null;
  } catch {
    return null;
  }
};

export function PresentationEditorPage() {
  const { token } = useAuth();
  const { showError } = useToast();
  const navigate = useNavigate();
  const { presentationId, slideNumber } = useParams();
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [titleDialogOpen, setTitleDialogOpen] = useState(false);
  const [thumbnailDialogOpen, setThumbnailDialogOpen] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [thumbnailInput, setThumbnailInput] = useState('');
  const [textDialogOpen, setTextDialogOpen] = useState(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [textForm, setTextForm] = useState<TextFormState>(defaultTextForm);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [editingImageId, setEditingImageId] = useState<string | null>(null);
  const [imageForm, setImageForm] = useState<ImageFormState>(defaultImageForm);
  const [videoDialogOpen, setVideoDialogOpen] = useState(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [videoForm, setVideoForm] = useState<VideoFormState>(defaultVideoForm);
  const [codeDialogOpen, setCodeDialogOpen] = useState(false);
  const [editingCodeId, setEditingCodeId] = useState<string | null>(null);
  const [codeForm, setCodeForm] = useState<CodeFormState>(defaultCodeForm);
  const [fontDialogOpen, setFontDialogOpen] = useState(false);
  const [fontFamilyInput, setFontFamilyInput] = useState<'Arial' | 'Georgia' | 'Courier New'>('Arial');
  const [backgroundDialogOpen, setBackgroundDialogOpen] = useState(false);
  const [backgroundForm, setBackgroundForm] = useState<BackgroundFormState>(defaultBackgroundForm);
  const [slidePanelOpen, setSlidePanelOpen] = useState(false);
  const [draggedSlideIndex, setDraggedSlideIndex] = useState<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const isAnyDialogOpen = confirmOpen
    || titleDialogOpen
    || thumbnailDialogOpen
    || textDialogOpen
    || imageDialogOpen
    || videoDialogOpen
    || codeDialogOpen
    || fontDialogOpen
    || backgroundDialogOpen
    || slidePanelOpen
    || historyOpen;

  useEffect(() => {
    if (!token) return;
    const load = async () => {
      try {
        const store = normalizeStore(await getStore(token));
        setPresentations(store.presentations);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to load presentations.';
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

  const hasMultipleSlides = Boolean(currentPresentation && currentPresentation.slides.length >= 2);
  const isFirstSlide = currentSlideNumber <= 1;
  const isLastSlide = Boolean(currentPresentation && currentSlideNumber >= currentPresentation.slides.length);
  const currentSlide = currentPresentation?.slides[currentSlideNumber - 1];
  const textElements = (currentSlide?.elements ?? []).filter((element): element is TextElement => element.type === 'text');
  const imageElements = (currentSlide?.elements ?? []).filter((element): element is ImageElement => element.type === 'image');
  const videoElements = (currentSlide?.elements ?? []).filter((element): element is VideoElement => element.type === 'video');
  const codeElements = (currentSlide?.elements ?? []).filter((element): element is CodeElement => element.type === 'code');
  const activeBackground = resolveSlideBackground(currentSlide?.background, currentPresentation?.defaultBackground);
  const activeBackgroundSx = backgroundToSx(activeBackground);
  const renderZIndexById = useMemo(() => {
    const sorted = [...(currentSlide?.elements ?? [])].sort((a, b) => a.zIndex - b.zIndex);
    return new Map(sorted.map((element, index) => [element.id, index + 1]));
  }, [currentSlide]);

  const getRenderZIndex = (elementId: string) => renderZIndexById.get(elementId) ?? 1;

  const navigateToSlide = (targetSlideNumber: number) => {
    if (!currentPresentation) return;
    const clamped = Math.max(1, Math.min(targetSlideNumber, currentPresentation.slides.length));
    navigate(`/presentation/${currentPresentation.id}/${clamped}`);
  };

  const savePresentations = async (nextPresentations: Presentation[]) => {
    if (!token) return;
    await setStore(token, { presentations: nextPresentations });
    setPresentations(nextPresentations);
  };

  const replaceCurrentPresentation = async (updater: (_current: Presentation) => Presentation) => {
    if (!currentPresentation) return;
    const nextPresentations = presentations.map((item) => {
      if (item.id !== currentPresentation.id) return item;
      const updated = updater(item);
      const slidesChanged = JSON.stringify(item.slides) !== JSON.stringify(updated.slides);
      if (!slidesChanged) return updated;

      const existingHistory = item.history || [];
      const now = Date.now();
      const last = existingHistory[existingHistory.length - 1];
      if (last && now - last.timestamp < 60_000) {
        return updated;
      }

      return {
        ...updated,
        history: [
          ...existingHistory,
          {
            timestamp: now,
            slides: item.slides,
          },
        ],
      };
    });
    await savePresentations(nextPresentations);
  };

  const updateCurrentSlide = async (updater: (_slide: Slide) => Slide) => {
    if (!currentPresentation) return;
    await replaceCurrentPresentation((current) => ({
      ...current,
      slides: current.slides.map((slide, index) => (index === currentSlideNumber - 1 ? updater(slide) : slide)),
    }));
  };

  const {
    slideDeckRef,
    selectedElement,
    setSelectedElement,
    mergeElementBounds,
    renderResizeHandles,
    scheduleSelectElement,
    cancelScheduledClickAndOpen,
    clearSelectionIfElementRemoved,
    beginMove,
  } = useSlideElementTransform({
    updateCurrentSlide,
    showError,
    presentationId,
    slideNumber: currentSlideNumber,
  });

  const handleDeletePresentation = async () => {
    if (!token || !currentPresentation) return;
    try {
      const nextPresentations = presentations.filter((item) => item.id !== currentPresentation.id);
      await savePresentations(nextPresentations);
      navigate('/dashboard');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete presentation.';
      showError(message);
    } finally {
      setConfirmOpen(false);
    }
  };

  const handleSaveTitle = async () => {
    if (!titleInput.trim()) {
      showError('Title cannot be empty.');
      return;
    }
    try {
      await replaceCurrentPresentation((current) => ({
        ...current,
        name: titleInput.trim(),
      }));
      setTitleDialogOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update title.';
      showError(message);
    }
  };

  const handleSaveThumbnail = async () => {
    try {
      await replaceCurrentPresentation((current) => ({
        ...current,
        thumbnail: thumbnailInput.trim(),
      }));
      setThumbnailDialogOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update thumbnail.';
      showError(message);
    }
  };

  const handleCreateSlide = async () => {
    if (!currentPresentation) return;
    const newSlide: Slide = { id: crypto.randomUUID(), elements: [] };
    const nextSlideNumber = currentPresentation.slides.length + 1;
    try {
      await replaceCurrentPresentation((current) => ({
        ...current,
        slides: [...current.slides, newSlide],
      }));
      navigateToSlide(nextSlideNumber);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create slide.';
      showError(message);
    }
  };

  const handleDeleteSlide = async () => {
    if (!currentPresentation) return;
    if (currentPresentation.slides.length === 1) {
      showError('Only 1 slide left. Please delete the whole presentation instead.');
      return;
    }

    try {
      await replaceCurrentPresentation((current) => ({
        ...current,
        slides: current.slides.filter((_, index) => index !== currentSlideNumber - 1),
      }));
      navigateToSlide(Math.max(1, currentSlideNumber - 1));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete slide.';
      showError(message);
    }
  };

  const handleOpenCreateText = () => {
    setEditingTextId(null);
    setTextForm(defaultTextForm);
    setTextDialogOpen(true);
  };

  const handleOpenEditText = (element: TextElement) => {
    setEditingTextId(element.id);
    setTextForm({
      width: String(element.width),
      height: String(element.height),
      x: String(element.x),
      y: String(element.y),
      text: element.text,
      fontSizeEm: String(element.fontSizeEm),
      color: element.color,
    });
    setTextDialogOpen(true);
  };

  const handleSaveTextElement = async () => {
    const existingText = editingTextId ? textElements.find((item) => item.id === editingTextId) : undefined;
    const width = editingTextId && existingText ? existingText.width : clampPercent(Number(textForm.width));
    const height = editingTextId && existingText ? existingText.height : clampPercent(Number(textForm.height));
    const x = editingTextId && existingText ? existingText.x : clampPercent(Number(textForm.x));
    const y = editingTextId && existingText ? existingText.y : clampPercent(Number(textForm.y));
    const fontSizeEm = Number(textForm.fontSizeEm);
    const color = textForm.color.trim();

    if (!textForm.text.trim()) {
      showError('Text cannot be empty.');
      return;
    }
    if (!editingTextId) {
      if (Number.isNaN(width) || Number.isNaN(height) || width <= 0 || height <= 0) {
        showError('Width/height must be a number between 0 and 100.');
        return;
      }
      if (Number.isNaN(x) || Number.isNaN(y)) {
        showError('X/Y must be a number between 0 and 100.');
        return;
      }
    }
    if (Number.isNaN(fontSizeEm) || fontSizeEm <= 0) {
      showError('Font size must be a positive number.');
      return;
    }

    const nextElement: TextElement = {
      id: editingTextId || crypto.randomUUID(),
      type: 'text',
      width,
      height,
      x,
      y,
      zIndex: editingTextId ? (textElements.find((item) => item.id === editingTextId)?.zIndex ?? Date.now()) : Date.now(),
      text: textForm.text,
      fontSizeEm,
      color: color || '#000000',
    };

    try {
      await updateCurrentSlide((slide) => {
        if (!editingTextId) {
          return {
            ...slide,
            elements: [...slide.elements, nextElement],
          };
        }
        return {
          ...slide,
          elements: slide.elements.map((element) => (element.type === 'text' && element.id === editingTextId ? nextElement : element)),
        };
      });
      setTextDialogOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save text element.';
      showError(message);
    }
  };

  const handleDeleteText = async (elementId: string) => {
    clearSelectionIfElementRemoved(elementId);
    try {
      await updateCurrentSlide((slide) => ({
        ...slide,
        elements: slide.elements.filter((element) => !(element.type === 'text' && element.id === elementId)),
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete text element.';
      showError(message);
    }
  };

  const handleOpenCreateImage = () => {
    setEditingImageId(null);
    setImageForm(defaultImageForm);
    setImageDialogOpen(true);
  };

  const handleOpenEditImage = (element: ImageElement) => {
    setEditingImageId(element.id);
    setImageForm({
      width: String(element.width),
      height: String(element.height),
      x: String(element.x),
      y: String(element.y),
      src: element.src,
      alt: element.alt,
    });
    setImageDialogOpen(true);
  };

  const handleImageFileUpload = async (file: File) => {
    const reader = new FileReader();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
          return;
        }
        reject(new Error('Failed to read image file.'));
      };
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });
    setImageForm((prev) => ({ ...prev, src: dataUrl }));
  };

  const handleSaveImageElement = async () => {
    const existingImage = editingImageId ? imageElements.find((item) => item.id === editingImageId) : undefined;
    const width = editingImageId && existingImage ? existingImage.width : clampPercent(Number(imageForm.width));
    const height = editingImageId && existingImage ? existingImage.height : clampPercent(Number(imageForm.height));
    const x = editingImageId && existingImage ? existingImage.x : clampPercent(Number(imageForm.x));
    const y = editingImageId && existingImage ? existingImage.y : clampPercent(Number(imageForm.y));
    const src = imageForm.src.trim();
    const alt = imageForm.alt.trim();

    if (!src) {
      showError('Please provide an image URL or upload a file.');
      return;
    }
    if (!editingImageId) {
      if (Number.isNaN(width) || Number.isNaN(height) || width <= 0 || height <= 0) {
        showError('Width/height must be a number between 0 and 100.');
        return;
      }
      if (Number.isNaN(x) || Number.isNaN(y)) {
        showError('X/Y must be a number between 0 and 100.');
        return;
      }
    }

    const nextElement: ImageElement = {
      id: editingImageId || crypto.randomUUID(),
      type: 'image',
      width,
      height,
      x,
      y,
      zIndex: editingImageId ? (imageElements.find((item) => item.id === editingImageId)?.zIndex ?? Date.now()) : Date.now(),
      src,
      alt,
    };

    try {
      await updateCurrentSlide((slide) => {
        if (!editingImageId) {
          return {
            ...slide,
            elements: [...slide.elements, nextElement],
          };
        }
        return {
          ...slide,
          elements: slide.elements.map((element) => (element.type === 'image' && element.id === editingImageId ? nextElement : element)),
        };
      });
      setImageDialogOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save image element.';
      showError(message);
    }
  };

  const handleDeleteImage = async (elementId: string) => {
    clearSelectionIfElementRemoved(elementId);
    try {
      await updateCurrentSlide((slide) => ({
        ...slide,
        elements: slide.elements.filter((element) => !(element.type === 'image' && element.id === elementId)),
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete image element.';
      showError(message);
    }
  };

  const handleOpenCreateVideo = () => {
    setEditingVideoId(null);
    setVideoForm(defaultVideoForm);
    setVideoDialogOpen(true);
  };

  const handleOpenEditVideo = (element: VideoElement) => {
    setEditingVideoId(element.id);
    setVideoForm({
      width: String(element.width),
      height: String(element.height),
      x: String(element.x),
      y: String(element.y),
      src: element.src,
      autoplay: element.autoplay,
    });
    setVideoDialogOpen(true);
  };

  const handleSaveVideoElement = async () => {
    const existingVideo = editingVideoId ? videoElements.find((item) => item.id === editingVideoId) : undefined;
    const width = editingVideoId && existingVideo ? existingVideo.width : clampPercent(Number(videoForm.width));
    const height = editingVideoId && existingVideo ? existingVideo.height : clampPercent(Number(videoForm.height));
    const x = editingVideoId && existingVideo ? existingVideo.x : clampPercent(Number(videoForm.x));
    const y = editingVideoId && existingVideo ? existingVideo.y : clampPercent(Number(videoForm.y));
    const normalizedSrc = normalizeYouTubeEmbedUrl(videoForm.src);

    if (!normalizedSrc) {
      showError('Please enter a valid YouTube URL (watch, shorts, youtu.be, or embed).');
      return;
    }
    if (!editingVideoId) {
      if (Number.isNaN(width) || Number.isNaN(height) || width <= 0 || height <= 0) {
        showError('Width/height must be a number between 0 and 100.');
        return;
      }
      if (Number.isNaN(x) || Number.isNaN(y)) {
        showError('X/Y must be a number between 0 and 100.');
        return;
      }
    }

    const nextElement: VideoElement = {
      id: editingVideoId || crypto.randomUUID(),
      type: 'video',
      width,
      height,
      x,
      y,
      zIndex: editingVideoId ? (videoElements.find((item) => item.id === editingVideoId)?.zIndex ?? Date.now()) : Date.now(),
      src: normalizedSrc,
      autoplay: videoForm.autoplay,
    };

    try {
      await updateCurrentSlide((slide) => {
        if (!editingVideoId) {
          return {
            ...slide,
            elements: [...slide.elements, nextElement],
          };
        }
        return {
          ...slide,
          elements: slide.elements.map((element) => (element.type === 'video' && element.id === editingVideoId ? nextElement : element)),
        };
      });
      setVideoDialogOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save video element.';
      showError(message);
    }
  };

  const handleDeleteVideo = async (elementId: string) => {
    clearSelectionIfElementRemoved(elementId);
    try {
      await updateCurrentSlide((slide) => ({
        ...slide,
        elements: slide.elements.filter((element) => !(element.type === 'video' && element.id === elementId)),
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete video element.';
      showError(message);
    }
  };

  const handleOpenCreateCode = () => {
    setEditingCodeId(null);
    setCodeForm(defaultCodeForm);
    setCodeDialogOpen(true);
  };

  const handleOpenEditCode = (element: CodeElement) => {
    setEditingCodeId(element.id);
    setCodeForm({
      width: String(element.width),
      height: String(element.height),
      x: String(element.x),
      y: String(element.y),
      code: element.code,
      fontSizeEm: String(element.fontSizeEm),
    });
    setCodeDialogOpen(true);
  };

  const handleSaveCodeElement = async () => {
    const existingCode = editingCodeId ? codeElements.find((item) => item.id === editingCodeId) : undefined;
    const width = editingCodeId && existingCode ? existingCode.width : clampPercent(Number(codeForm.width));
    const height = editingCodeId && existingCode ? existingCode.height : clampPercent(Number(codeForm.height));
    const x = editingCodeId && existingCode ? existingCode.x : clampPercent(Number(codeForm.x));
    const y = editingCodeId && existingCode ? existingCode.y : clampPercent(Number(codeForm.y));
    const fontSizeEm = Number(codeForm.fontSizeEm);
    const code = codeForm.code;

    if (!code.trim()) {
      showError('Code cannot be empty.');
      return;
    }
    if (!editingCodeId) {
      if (Number.isNaN(width) || Number.isNaN(height) || width <= 0 || height <= 0) {
        showError('Width/height must be a number between 0 and 100.');
        return;
      }
      if (Number.isNaN(x) || Number.isNaN(y)) {
        showError('X/Y must be a number between 0 and 100.');
        return;
      }
    }
    if (Number.isNaN(fontSizeEm) || fontSizeEm <= 0) {
      showError('Font size must be a positive number.');
      return;
    }

    const nextElement: CodeElement = {
      id: editingCodeId || crypto.randomUUID(),
      type: 'code',
      width,
      height,
      x,
      y,
      zIndex: editingCodeId ? (codeElements.find((item) => item.id === editingCodeId)?.zIndex ?? Date.now()) : Date.now(),
      code,
      fontSizeEm,
      language: detectCodeLanguage(code),
    };

    try {
      await updateCurrentSlide((slide) => {
        if (!editingCodeId) {
          return {
            ...slide,
            elements: [...slide.elements, nextElement],
          };
        }
        return {
          ...slide,
          elements: slide.elements.map((element) => (element.type === 'code' && element.id === editingCodeId ? nextElement : element)),
        };
      });
      setCodeDialogOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save code block.';
      showError(message);
    }
  };

  const handleDeleteCode = async (elementId: string) => {
    clearSelectionIfElementRemoved(elementId);
    try {
      await updateCurrentSlide((slide) => ({
        ...slide,
        elements: slide.elements.filter((element) => !(element.type === 'code' && element.id === elementId)),
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete code block.';
      showError(message);
    }
  };

  const buildBackground = (
    type: BackgroundStyle['type'],
    color: string,
    colorA: string,
    colorB: string,
    direction: 'to right' | 'to bottom',
    imageUrl: string,
  ): BackgroundStyle => {
    if (type === 'solid') return { type, color: color || '#ffffff' };
    if (type === 'gradient') return { type, colorA: colorA || '#ffffff', colorB: colorB || '#f0f0f0', direction };
    return { type, url: imageUrl };
  };

  const handleOpenFontDialog = () => {
    if (!currentPresentation) return;
    setFontFamilyInput(currentPresentation.fontFamily || 'Arial');
    setFontDialogOpen(true);
  };

  const handleSaveFont = async () => {
    try {
      await replaceCurrentPresentation((current) => ({
        ...current,
        fontFamily: fontFamilyInput,
      }));
      setFontDialogOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update font.';
      showError(message);
    }
  };

  const handleOpenBackgroundDialog = () => {
    if (!currentPresentation) return;
    const defaultBg = currentPresentation.defaultBackground;
    const slideBg = currentSlide?.background;
    setBackgroundForm({
      defaultType: defaultBg?.type || 'solid',
      defaultColor: defaultBg?.type === 'solid' ? defaultBg.color : '#ffffff',
      defaultColorA: defaultBg?.type === 'gradient' ? defaultBg.colorA : '#ffffff',
      defaultColorB: defaultBg?.type === 'gradient' ? defaultBg.colorB : '#f0f0f0',
      defaultDirection: defaultBg?.type === 'gradient' ? defaultBg.direction : 'to right',
      defaultImageUrl: defaultBg?.type === 'image' ? defaultBg.url : '',
      slideType: slideBg?.type || 'solid',
      slideColor: slideBg?.type === 'solid' ? slideBg.color : '#ffffff',
      slideColorA: slideBg?.type === 'gradient' ? slideBg.colorA : '#ffffff',
      slideColorB: slideBg?.type === 'gradient' ? slideBg.colorB : '#f0f0f0',
      slideDirection: slideBg?.type === 'gradient' ? slideBg.direction : 'to right',
      slideImageUrl: slideBg?.type === 'image' ? slideBg.url : '',
    });
    setBackgroundDialogOpen(true);
  };

  const handleSaveBackground = async () => {
    if (!currentSlide) return;
    try {
      const nextDefault = buildBackground(
        backgroundForm.defaultType,
        backgroundForm.defaultColor,
        backgroundForm.defaultColorA,
        backgroundForm.defaultColorB,
        backgroundForm.defaultDirection,
        backgroundForm.defaultImageUrl,
      );
      const nextSlideBg = buildBackground(
        backgroundForm.slideType,
        backgroundForm.slideColor,
        backgroundForm.slideColorA,
        backgroundForm.slideColorB,
        backgroundForm.slideDirection,
        backgroundForm.slideImageUrl,
      );
      await replaceCurrentPresentation((current) => ({
        ...current,
        defaultBackground: nextDefault,
        slides: current.slides.map((slide, index) => (index === currentSlideNumber - 1 ? { ...slide, background: nextSlideBg } : slide)),
      }));
      setBackgroundDialogOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update background.';
      showError(message);
    }
  };

  const handleReorderSlides = async (fromIndex: number, toIndex: number) => {
    if (!currentPresentation || fromIndex === toIndex) return;
    try {
      await replaceCurrentPresentation((current) => {
        const nextSlides = [...current.slides];
        const [moved] = nextSlides.splice(fromIndex, 1);
        nextSlides.splice(toIndex, 0, moved);
        return {
          ...current,
          slides: nextSlides,
        };
      });
      navigateToSlide(toIndex + 1);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to reorder slides.';
      showError(message);
    }
  };

  const handleRestoreHistory = async (timestamp: number) => {
    if (!currentPresentation) return;
    const target = (currentPresentation.history || []).find((item) => item.timestamp === timestamp);
    if (!target) return;
    try {
      await replaceCurrentPresentation((current) => ({
        ...current,
        slides: target.slides,
      }));
      navigateToSlide(1);
      setHistoryOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to restore revision.';
      showError(message);
    }
  };

  useEffect(() => {
    if (!currentPresentation) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedElement(null);
      }
      if (event.key === 'ArrowLeft' && !isFirstSlide) {
        navigateToSlide(currentSlideNumber - 1);
      }
      if (event.key === 'ArrowRight' && !isLastSlide) {
        navigateToSlide(currentSlideNumber + 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [currentPresentation, currentSlideNumber, isFirstSlide, isLastSlide]);

  if (!currentPresentation) {
    return (
      <Stack spacing={2}>
        <Typography variant="h5" fontWeight={800}>Presentation not found</Typography>
        <Button variant="outlined" onClick={() => navigate('/dashboard')}>Back to Dashboard</Button>
      </Stack>
    );
  }

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="space-between">
        <Button variant="outlined" onClick={() => navigate('/dashboard')}>Back</Button>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" onClick={handleOpenFontDialog}>Font</Button>
          <Button variant="outlined" onClick={handleOpenBackgroundDialog}>Background</Button>
          <Button variant="outlined" onClick={() => setSlidePanelOpen(true)}>Slides</Button>
          <Button variant="outlined" onClick={() => setHistoryOpen(true)}>History</Button>
          <Button
            variant="outlined"
            onClick={() => window.open(`/preview/${currentPresentation.id}/${currentSlideNumber}`, '_blank', 'noopener,noreferrer')}
          >
            Preview
          </Button>
          <Button color="error" variant="outlined" onClick={() => setConfirmOpen(true)}>Delete Presentation</Button>
        </Stack>
      </Stack>

      <Stack direction="row" alignItems="center" spacing={1}>
        <Typography variant="h4" fontWeight={800}>{currentPresentation.name}</Typography>
        <IconButton
          aria-label="edit presentation title"
          onClick={() => {
            setTitleInput(currentPresentation.name);
            setTitleDialogOpen(true);
          }}
          size="small"
        >
          <EditIcon fontSize="small" />
        </IconButton>
      </Stack>
      <Typography color="text.secondary">{currentPresentation.description}</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <Button
          variant="outlined"
          onClick={() => {
            setThumbnailInput(currentPresentation.thumbnail);
            setThumbnailDialogOpen(true);
          }}
        >
          Edit Thumbnail
        </Button>
        <Button variant="contained" onClick={handleCreateSlide}>Add Slide</Button>
        <Button color="error" variant="outlined" onClick={handleDeleteSlide}>Delete Slide</Button>
        <Button variant="outlined" onClick={handleOpenCreateText}>Add Text</Button>
        <Button variant="outlined" onClick={handleOpenCreateImage}>Add Image</Button>
        <Button variant="outlined" onClick={handleOpenCreateVideo}>Add Video</Button>
        <Button variant="outlined" onClick={handleOpenCreateCode}>Add Code</Button>
      </Stack>

      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 3, minHeight: 300 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography>Slide {currentSlideNumber}</Typography>
          {hasMultipleSlides ? (
            <Stack direction="row" spacing={1}>
              <IconButton
                aria-label="previous slide"
                disabled={isFirstSlide}
                onClick={() => navigateToSlide(currentSlideNumber - 1)}
              >
                <ChevronLeftIcon />
              </IconButton>
              <IconButton
                aria-label="next slide"
                disabled={isLastSlide}
                onClick={() => navigateToSlide(currentSlideNumber + 1)}
              >
                <ChevronRightIcon />
              </IconButton>
            </Stack>
          ) : null}
        </Stack>
        <Box
          ref={slideDeckRef}
          key={currentSlideNumber}
          onPointerDown={(event) => {
            if (isAnyDialogOpen) return;
            if (event.target === event.currentTarget) {
              setSelectedElement(null);
            }
          }}
          sx={{
            mt: 2,
            width: '100%',
            aspectRatio: '16 / 9',
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            position: 'relative',
            overflow: 'hidden',
            pointerEvents: isAnyDialogOpen ? 'none' : 'auto',
            ...activeBackgroundSx,
            animation: 'fadeIn 250ms ease',
            '@keyframes fadeIn': {
              from: { opacity: 0.7 },
              to: { opacity: 1 },
            },
          }}
        >
          {textElements.map((element) => {
            const bounds = mergeElementBounds('text', element.id, element.x, element.y, element.width, element.height);
            const isSelected = selectedElement?.kind === 'text' && selectedElement.id === element.id;
            return (
              <Box
                key={element.id}
                role="presentation"
                onClick={(event) => {
                  event.stopPropagation();
                  scheduleSelectElement('text', element.id);
                }}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  cancelScheduledClickAndOpen();
                  handleOpenEditText(element);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  void handleDeleteText(element.id);
                }}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  if ((event.target as HTMLElement).closest('[data-slide-corner]')) return;
                  event.stopPropagation();
                  if (selectedElement?.kind === 'text' && selectedElement.id === element.id) {
                    beginMove(event, 'text', element.id, bounds);
                  }
                }}
                sx={{
                  position: 'absolute',
                  left: `${bounds.x}%`,
                  top: `${bounds.y}%`,
                  width: `${bounds.w}%`,
                  height: `${bounds.h}%`,
                  border: '1px solid #d9d9d9',
                  overflow: 'auto',
                  p: 1,
                  whiteSpace: 'pre-wrap',
                  color: element.color,
                  fontSize: `${element.fontSizeEm}em`,
                  fontFamily: currentPresentation.fontFamily || 'Arial',
                  zIndex: getRenderZIndex(element.id),
                  textAlign: 'left',
                  cursor: isSelected ? 'move' : 'default',
                  outline: isSelected ? '2px solid' : 'none',
                  outlineColor: 'primary.main',
                  boxSizing: 'border-box',
                }}
              >
                {element.text}
                {isSelected ? renderResizeHandles('text', element.id, bounds) : null}
              </Box>
            );
          })}
          {imageElements.map((element) => {
            const bounds = mergeElementBounds('image', element.id, element.x, element.y, element.width, element.height);
            const isSelected = selectedElement?.kind === 'image' && selectedElement.id === element.id;
            return (
              <Box
                key={element.id}
                role="presentation"
                onClick={(event) => {
                  event.stopPropagation();
                  scheduleSelectElement('image', element.id);
                }}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  cancelScheduledClickAndOpen();
                  handleOpenEditImage(element);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  void handleDeleteImage(element.id);
                }}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  if ((event.target as HTMLElement).closest('[data-slide-corner]')) return;
                  event.stopPropagation();
                  if (selectedElement?.kind === 'image' && selectedElement.id === element.id) {
                    beginMove(event, 'image', element.id, bounds);
                  }
                }}
                sx={{
                  position: 'absolute',
                  left: `${bounds.x}%`,
                  top: `${bounds.y}%`,
                  width: `${bounds.w}%`,
                  height: `${bounds.h}%`,
                  border: '1px solid #d9d9d9',
                  zIndex: getRenderZIndex(element.id),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: '#fafafa',
                  overflow: 'hidden',
                  cursor: isSelected ? 'move' : 'default',
                  outline: isSelected ? '2px solid' : 'none',
                  outlineColor: 'primary.main',
                  boxSizing: 'border-box',
                }}
              >
                <Box
                  component="img"
                  src={element.src}
                  alt={element.alt}
                  sx={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }}
                />
                {isSelected ? renderResizeHandles('image', element.id, bounds) : null}
              </Box>
            );
          })}
          {videoElements.map((element) => {
            const bounds = mergeElementBounds('video', element.id, element.x, element.y, element.width, element.height);
            const isSelected = selectedElement?.kind === 'video' && selectedElement.id === element.id;
            return (
              <Box
                key={element.id}
                role="presentation"
                onClick={(event) => {
                  event.stopPropagation();
                  scheduleSelectElement('video', element.id);
                }}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  cancelScheduledClickAndOpen();
                  handleOpenEditVideo(element);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  void handleDeleteVideo(element.id);
                }}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  if ((event.target as HTMLElement).closest('[data-slide-corner]')) return;
                  event.stopPropagation();
                  if (selectedElement?.kind === 'video' && selectedElement.id === element.id) {
                    beginMove(event, 'video', element.id, bounds);
                  }
                }}
                sx={{
                  position: 'absolute',
                  left: `${bounds.x}%`,
                  top: `${bounds.y}%`,
                  width: `${bounds.w}%`,
                  height: `${bounds.h}%`,
                  border: '1px solid #d9d9d9',
                  zIndex: getRenderZIndex(element.id),
                  bgcolor: '#000',
                  overflow: 'hidden',
                  cursor: isSelected ? 'move' : 'default',
                  outline: isSelected ? '2px solid' : 'none',
                  outlineColor: 'primary.main',
                  boxSizing: 'border-box',
                }}
              >
                <Box
                  component="iframe"
                  src={element.autoplay ? `${element.src}${element.src.includes('?') ? '&' : '?'}autoplay=1` : element.src}
                  title="slide video"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  sx={{ width: '100%', height: '100%', border: 0, pointerEvents: 'none' }}
                />
                {isSelected ? renderResizeHandles('video', element.id, bounds) : null}
              </Box>
            );
          })}
          {codeElements.map((element) => {
            const bounds = mergeElementBounds('code', element.id, element.x, element.y, element.width, element.height);
            const isSelected = selectedElement?.kind === 'code' && selectedElement.id === element.id;
            return (
              <Box
                key={element.id}
                role="presentation"
                onClick={(event) => {
                  event.stopPropagation();
                  scheduleSelectElement('code', element.id);
                }}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  cancelScheduledClickAndOpen();
                  handleOpenEditCode(element);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  void handleDeleteCode(element.id);
                }}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  if ((event.target as HTMLElement).closest('[data-slide-corner]')) return;
                  event.stopPropagation();
                  if (selectedElement?.kind === 'code' && selectedElement.id === element.id) {
                    beginMove(event, 'code', element.id, bounds);
                  }
                }}
                sx={{
                  position: 'absolute',
                  left: `${bounds.x}%`,
                  top: `${bounds.y}%`,
                  width: `${bounds.w}%`,
                  height: `${bounds.h}%`,
                  border: '1px solid #d9d9d9',
                  zIndex: getRenderZIndex(element.id),
                  overflow: 'auto',
                  bgcolor: '#fafafa',
                  cursor: isSelected ? 'move' : 'default',
                  outline: isSelected ? '2px solid' : 'none',
                  outlineColor: 'primary.main',
                  boxSizing: 'border-box',
                }}
              >
                <SyntaxHighlighter
                  language={element.language}
                  style={atomOneLight}
                  customStyle={{ margin: 0, minHeight: '100%', fontSize: `${element.fontSizeEm}em`, fontFamily: 'monospace', pointerEvents: 'none' }}
                  wrapLongLines={false}
                >
                  {element.code}
                </SyntaxHighlighter>
                {isSelected ? renderResizeHandles('code', element.id, bounds) : null}
              </Box>
            );
          })}

          <Typography
            sx={{ position: 'absolute', left: 8, bottom: 8 }}
            variant="caption"
            color="text.secondary"
          >
            {currentSlideNumber}
          </Typography>
        </Box>
      </Box>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
        <DialogTitle>Are you sure?</DialogTitle>
        <DialogContent>
          <Typography>Deleting will return you to the Dashboard.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)}>No</Button>
          <Button color="error" variant="contained" onClick={handleDeletePresentation}>Yes</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={titleDialogOpen} onClose={() => setTitleDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Edit title</DialogTitle>
        <DialogContent>
          <TextField
            label="Title"
            value={titleInput}
            onChange={(event) => setTitleInput(event.target.value)}
            fullWidth
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTitleDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleSaveTitle} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={thumbnailDialogOpen} onClose={() => setThumbnailDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Edit thumbnail</DialogTitle>
        <DialogContent>
          <TextField
            label="Thumbnail URL"
            value={thumbnailInput}
            onChange={(event) => setThumbnailInput(event.target.value)}
            fullWidth
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setThumbnailDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleSaveThumbnail} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={textDialogOpen} onClose={() => setTextDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{editingTextId ? 'Edit text box' : 'Add text box'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {editingTextId ? null : (
              <>
                <Stack direction="row" spacing={2}>
                  <TextField
                    label="Width (%)"
                    value={textForm.width}
                    onChange={(event) => setTextForm((prev) => ({ ...prev, width: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Height (%)"
                    value={textForm.height}
                    onChange={(event) => setTextForm((prev) => ({ ...prev, height: event.target.value }))}
                    fullWidth
                  />
                </Stack>
                <Stack direction="row" spacing={2}>
                  <TextField
                    label="X (%)"
                    value={textForm.x}
                    onChange={(event) => setTextForm((prev) => ({ ...prev, x: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Y (%)"
                    value={textForm.y}
                    onChange={(event) => setTextForm((prev) => ({ ...prev, y: event.target.value }))}
                    fullWidth
                  />
                </Stack>
              </>
            )}
            <TextField
              label="Font Size (em)"
              value={textForm.fontSizeEm}
              onChange={(event) => setTextForm((prev) => ({ ...prev, fontSizeEm: event.target.value }))}
              fullWidth
            />
            <TextField
              label="Color (HEX)"
              value={textForm.color}
              onChange={(event) => setTextForm((prev) => ({ ...prev, color: event.target.value }))}
              fullWidth
            />
            <TextField
              label="Text"
              value={textForm.text}
              onChange={(event) => setTextForm((prev) => ({ ...prev, text: event.target.value }))}
              multiline
              minRows={4}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTextDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveTextElement}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={imageDialogOpen} onClose={() => setImageDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{editingImageId ? 'Edit image' : 'Add image'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {editingImageId ? null : (
              <>
                <Stack direction="row" spacing={2}>
                  <TextField
                    label="Width (%)"
                    value={imageForm.width}
                    onChange={(event) => setImageForm((prev) => ({ ...prev, width: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Height (%)"
                    value={imageForm.height}
                    onChange={(event) => setImageForm((prev) => ({ ...prev, height: event.target.value }))}
                    fullWidth
                  />
                </Stack>
                <Stack direction="row" spacing={2}>
                  <TextField
                    label="X (%)"
                    value={imageForm.x}
                    onChange={(event) => setImageForm((prev) => ({ ...prev, x: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Y (%)"
                    value={imageForm.y}
                    onChange={(event) => setImageForm((prev) => ({ ...prev, y: event.target.value }))}
                    fullWidth
                  />
                </Stack>
              </>
            )}
            <TextField
              label="Image URL or Base64"
              value={imageForm.src}
              onChange={(event) => setImageForm((prev) => ({ ...prev, src: event.target.value }))}
              fullWidth
            />
            <Button variant="outlined" component="label">
              Upload Image File
              <input
                hidden
                type="file"
                accept="image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  void handleImageFileUpload(file);
                  event.currentTarget.value = '';
                }}
              />
            </Button>
            <TextField
              label="Alt description"
              value={imageForm.alt}
              onChange={(event) => setImageForm((prev) => ({ ...prev, alt: event.target.value }))}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImageDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveImageElement}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={videoDialogOpen} onClose={() => setVideoDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{editingVideoId ? 'Edit video' : 'Add video'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {editingVideoId ? null : (
              <>
                <Stack direction="row" spacing={2}>
                  <TextField
                    label="Width (%)"
                    value={videoForm.width}
                    onChange={(event) => setVideoForm((prev) => ({ ...prev, width: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Height (%)"
                    value={videoForm.height}
                    onChange={(event) => setVideoForm((prev) => ({ ...prev, height: event.target.value }))}
                    fullWidth
                  />
                </Stack>
                <Stack direction="row" spacing={2}>
                  <TextField
                    label="X (%)"
                    value={videoForm.x}
                    onChange={(event) => setVideoForm((prev) => ({ ...prev, x: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Y (%)"
                    value={videoForm.y}
                    onChange={(event) => setVideoForm((prev) => ({ ...prev, y: event.target.value }))}
                    fullWidth
                  />
                </Stack>
              </>
            )}
            <TextField
              label="Youtube Embed URL"
              value={videoForm.src}
              onChange={(event) => setVideoForm((prev) => ({ ...prev, src: event.target.value }))}
              fullWidth
            />
            <FormControlLabel
              control={(
                <Checkbox
                  checked={videoForm.autoplay}
                  onChange={(event) => setVideoForm((prev) => ({ ...prev, autoplay: event.target.checked }))}
                />
              )}
              label="Autoplay"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setVideoDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveVideoElement}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={codeDialogOpen} onClose={() => setCodeDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{editingCodeId ? 'Edit code block' : 'Add code block'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {editingCodeId ? null : (
              <>
                <Stack direction="row" spacing={2}>
                  <TextField
                    label="Width (%)"
                    value={codeForm.width}
                    onChange={(event) => setCodeForm((prev) => ({ ...prev, width: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Height (%)"
                    value={codeForm.height}
                    onChange={(event) => setCodeForm((prev) => ({ ...prev, height: event.target.value }))}
                    fullWidth
                  />
                </Stack>
                <Stack direction="row" spacing={2}>
                  <TextField
                    label="X (%)"
                    value={codeForm.x}
                    onChange={(event) => setCodeForm((prev) => ({ ...prev, x: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Y (%)"
                    value={codeForm.y}
                    onChange={(event) => setCodeForm((prev) => ({ ...prev, y: event.target.value }))}
                    fullWidth
                  />
                </Stack>
              </>
            )}
            <TextField
              label="Font Size (em)"
              value={codeForm.fontSizeEm}
              onChange={(event) => setCodeForm((prev) => ({ ...prev, fontSizeEm: event.target.value }))}
              fullWidth
            />
            <TextField
              label="Code"
              value={codeForm.code}
              onChange={(event) => setCodeForm((prev) => ({ ...prev, code: event.target.value }))}
              multiline
              minRows={8}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCodeDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveCodeElement}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={fontDialogOpen} onClose={() => setFontDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Font Family</DialogTitle>
        <DialogContent>
          <TextField
            select
            label="Font"
            value={fontFamilyInput}
            onChange={(event) => setFontFamilyInput(event.target.value as 'Arial' | 'Georgia' | 'Courier New')}
            fullWidth
            sx={{ mt: 1 }}
          >
            <MenuItem value="Arial">Arial</MenuItem>
            <MenuItem value="Georgia">Georgia</MenuItem>
            <MenuItem value="Courier New">Courier New</MenuItem>
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFontDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveFont}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={slidePanelOpen} onClose={() => setSlidePanelOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Slide Control Panel</DialogTitle>
        <DialogContent>
          <Box sx={{ maxHeight: '70vh', overflow: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 1, pt: 1 }}>
            {currentPresentation.slides.map((slide, index) => (
              <Box
                key={slide.id}
                draggable
                onDragStart={() => setDraggedSlideIndex(index)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  if (draggedSlideIndex === null) return;
                  void handleReorderSlides(draggedSlideIndex, index);
                  setDraggedSlideIndex(null);
                }}
                sx={{
                  border: 1,
                  borderColor: index + 1 === currentSlideNumber ? 'primary.main' : 'divider',
                  borderRadius: 1,
                  aspectRatio: '2 / 1',
                  p: 1,
                  cursor: 'grab',
                  ...backgroundToSx(resolveSlideBackground(slide.background, currentPresentation.defaultBackground)),
                }}
              >
                <Button
                  variant={index + 1 === currentSlideNumber ? 'contained' : 'outlined'}
                  size="small"
                  onClick={() => {
                    navigateToSlide(index + 1);
                    setSlidePanelOpen(false);
                  }}
                >
                  Slide {index + 1}
                </Button>
                <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
                  Elements: {slide.elements.length}
                </Typography>
              </Box>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSlidePanelOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={backgroundDialogOpen} onClose={() => setBackgroundDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Theme & Background</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography fontWeight={700}>Default Background</Typography>
            <TextField select label="Type" value={backgroundForm.defaultType} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, defaultType: event.target.value as BackgroundStyle['type'] }))} fullWidth>
              <MenuItem value="solid">Solid</MenuItem>
              <MenuItem value="gradient">Gradient</MenuItem>
              <MenuItem value="image">Image</MenuItem>
            </TextField>
            {backgroundForm.defaultType === 'solid' ? <TextField label="Color" value={backgroundForm.defaultColor} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, defaultColor: event.target.value }))} fullWidth /> : null}
            {backgroundForm.defaultType === 'gradient' ? (
              <Stack direction="row" spacing={1}>
                <TextField label="Color A" value={backgroundForm.defaultColorA} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, defaultColorA: event.target.value }))} fullWidth />
                <TextField label="Color B" value={backgroundForm.defaultColorB} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, defaultColorB: event.target.value }))} fullWidth />
              </Stack>
            ) : null}
            {backgroundForm.defaultType === 'gradient' ? (
              <TextField select label="Direction" value={backgroundForm.defaultDirection} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, defaultDirection: event.target.value as 'to right' | 'to bottom' }))} fullWidth>
                <MenuItem value="to right">Left to right</MenuItem>
                <MenuItem value="to bottom">Top to bottom</MenuItem>
              </TextField>
            ) : null}
            {backgroundForm.defaultType === 'image' ? <TextField label="Image URL" value={backgroundForm.defaultImageUrl} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, defaultImageUrl: event.target.value }))} fullWidth /> : null}

            <Typography fontWeight={700}>Current Slide Background</Typography>
            <TextField select label="Type" value={backgroundForm.slideType} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, slideType: event.target.value as BackgroundStyle['type'] }))} fullWidth>
              <MenuItem value="solid">Solid</MenuItem>
              <MenuItem value="gradient">Gradient</MenuItem>
              <MenuItem value="image">Image</MenuItem>
            </TextField>
            {backgroundForm.slideType === 'solid' ? <TextField label="Color" value={backgroundForm.slideColor} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, slideColor: event.target.value }))} fullWidth /> : null}
            {backgroundForm.slideType === 'gradient' ? (
              <Stack direction="row" spacing={1}>
                <TextField label="Color A" value={backgroundForm.slideColorA} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, slideColorA: event.target.value }))} fullWidth />
                <TextField label="Color B" value={backgroundForm.slideColorB} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, slideColorB: event.target.value }))} fullWidth />
              </Stack>
            ) : null}
            {backgroundForm.slideType === 'gradient' ? (
              <TextField select label="Direction" value={backgroundForm.slideDirection} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, slideDirection: event.target.value as 'to right' | 'to bottom' }))} fullWidth>
                <MenuItem value="to right">Left to right</MenuItem>
                <MenuItem value="to bottom">Top to bottom</MenuItem>
              </TextField>
            ) : null}
            {backgroundForm.slideType === 'image' ? <TextField label="Image URL" value={backgroundForm.slideImageUrl} onChange={(event) => setBackgroundForm((prev) => ({ ...prev, slideImageUrl: event.target.value }))} fullWidth /> : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBackgroundDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveBackground}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Revision History</DialogTitle>
        <DialogContent>
          <Stack spacing={1} sx={{ mt: 1 }}>
            {(currentPresentation.history || []).length === 0 ? (
              <Typography color="text.secondary">No history yet (a snapshot is captured at most once per minute).</Typography>
            ) : (
              (currentPresentation.history || []).map((item) => (
                <Stack key={item.timestamp} direction="row" justifyContent="space-between" alignItems="center" sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1 }}>
                  <Typography variant="body2">{new Date(item.timestamp).toLocaleString()}</Typography>
                  <Button size="small" variant="outlined" onClick={() => void handleRestoreHistory(item.timestamp)}>
                    Restore
                  </Button>
                </Stack>
              ))
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

