export type HandwritingLanguageId = 'english' | 'bengali' | 'hindi';

export type WritingStyleId = 'neat' | 'natural' | 'cursive' | 'fast';

export interface CharacterSample {
  char: string;
  dataUrl: string; // Transparent PNG crop isolated from sample sheet
  approved: boolean;
  unclear?: boolean;
  inkCoverage: number; // 0..1 ratio to detect blank/noisy cells
  updatedAt: string;
}

export interface HandwritingDnaProfile {
  id: string;
  name: string;
  language: HandwritingLanguageId;
  writingStyle: WritingStyleId;
  isDefault: boolean;
  // Rendering calibration parameters
  penThickness: number; // 0.7..1.6
  inkColor: string; // hex color override
  letterSpacing: number; // -2..10 px
  lineSpacing: number; // 36..58 px
  writingSlant: number; // -8..12 deg
  baselineAlign: number; // -6..6 px jitter amplitude
  variation: number; // 0..100 % organic scale/tilt variance
  // Stored metadata only — heavy base64 images stored privately in IndexedDB
  sampleCount: number;
  approvedCount: number;
  coveragePct: number;
  sheetImagesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface LanguagePackInfo {
  id: HandwritingLanguageId;
  label: string;
  nativeLabel: string;
  ready: boolean;
  note: string;
}

export const LANGUAGE_PACKS: LanguagePackInfo[] = [
  {
    id: 'english',
    label: 'English',
    nativeLabel: 'English (A–Z, a–z, 0–9)',
    ready: true,
    note: 'Full calibration sheet & sample-based rendering active.',
  },
  {
    id: 'bengali',
    label: 'Bengali',
    nativeLabel: 'বাংলা (স্বরবর্ণ / ব্যঞ্জনবর্ণ)',
    ready: false,
    note: 'Separate Bengali glyph dataset & matra shaping planned (English DNA never applied to Bengali).',
  },
  {
    id: 'hindi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी (देवनागरी)',
    ready: false,
    note: 'Separate Devanagari dataset & shirorekha rules planned (English DNA never applied to Hindi).',
  },
];

// Sheet 1: Core English cell layout (8 cols x 10 rows = 80 slots, 74 active characters)
export const SHEET_1_COLS = 8;
export const SHEET_1_ROWS = 10;

export const SHEET_1_CHARS: string[] = [
  // Row 1-4: Uppercase A-Z (26) + Punctuation (6)
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  '.', ',', '?', '!', '-', ':',
  // Row 5-8: Lowercase a-z (26) + Symbols (6)
  ...'abcdefghijklmnopqrstuvwxyz'.split(''),
  ';', "'", '"', '(', ')', '/',
  // Row 9-10: Digits 0-9 (10) + Math/Common symbols (6)
  ...'0123456789'.split(''),
  '+', '=', '%', '&', '*', '_',
];

export const SHEET_2_BIGRAMS: string[] = [
  'th', 'he', 'in', 'er', 'an', 're',
  'on', 'at', 'en', 'nd', 'st', 'or',
  'the', 'and', 'for', 'with', 'that', 'from',
];
