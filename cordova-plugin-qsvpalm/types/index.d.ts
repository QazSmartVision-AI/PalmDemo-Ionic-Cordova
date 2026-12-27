/** A palm found in an image, in image pixels. */
export interface Palm {
  left: number;
  top: number;
  right: number;
  bottom: number;
  confidence: number;
  /** The inner side of the hand faces the camera, so a template can be taken. */
  usable: boolean;
}

export interface Photo {
  width: number;
  height: number;
  palm: Palm | null;
  /** Present when the palm is usable. Templates are 512 bytes, base64. */
  sharpness?: number;
  template?: string;
  /** A small JPEG of the photo, base64. */
  preview?: string;
}

/** One live camera frame. */
export interface Frame {
  width: number;
  height: number;
  palm: Palm | null;
  detectMs: number;
  /** True for the front camera, whose preview is mirrored. */
  mirrored: boolean;
}

export interface Extraction {
  sharpness?: number;
  /** Absent when the frame was less sharp than asked. */
  template?: string;
  extractMs?: number;
}

export interface QsvPalm {
  applicationId(): Promise<string>;
  create(license: string): Promise<void>;
  analyzePhoto(path: string, maxEdge?: number): Promise<Photo>;
  extractFrame(wantSharpness?: boolean, minSharpness?: number): Promise<Extraction>;
  releaseFrame(): Promise<void>;
  scores(probe: string, templates: string[]): Promise<number[]>;
  verify(first: string, second: string): Promise<number>;
  startCamera(options: {
    facing?: 'front' | 'back';
    onFrame: (frame: Frame) => void;
    onError?: (error: Error) => void;
  }): void;
  stopCamera(): Promise<void>;
}

declare global {
  const qsvpalm: QsvPalm;
}
