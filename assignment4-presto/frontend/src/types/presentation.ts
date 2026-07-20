export type TextElement = {
  id: string;
  type: 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  text: string;
  fontSizeEm: number;
  color: string;
};

export type ImageElement = {
  id: string;
  type: 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  src: string;
  alt: string;
};

export type VideoElement = {
  id: string;
  type: 'video';
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  src: string;
  autoplay: boolean;
};

export type CodeElement = {
  id: string;
  type: 'code';
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  code: string;
  fontSizeEm: number;
  language: 'c' | 'python' | 'javascript';
};

export type SlideElement = TextElement | ImageElement | VideoElement | CodeElement;

export type BackgroundStyle =
  | {
      type: 'solid';
      color: string;
    }
  | {
      type: 'gradient';
      colorA: string;
      colorB: string;
      direction: 'to right' | 'to bottom';
    }
  | {
      type: 'image';
      url: string;
    };

export type Slide = {
  id: string;
  elements: SlideElement[];
  background?: BackgroundStyle;
};

export type Presentation = {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  fontFamily?: 'Arial' | 'Georgia' | 'Courier New';
  defaultBackground?: BackgroundStyle;
  slides: Slide[];
  history?: Array<{
    timestamp: number;
    slides: Slide[];
  }>;
};

export type AppStore = {
  presentations: Presentation[];
};

