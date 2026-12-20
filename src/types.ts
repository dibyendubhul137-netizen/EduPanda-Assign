export type NavTab = 'home' | 'generator' | 'library' | 'account';

export type GeneratorMode = 'handwritten' | 'presentation' | 'blank-sheet';

export type CollegeLevel = string;

export type InkStyleId = 'blue-ballpoint' | 'black-gel' | 'fountain-navy';

export type PaperStyleId = 'college-ruled' | 'blank-a4' | 'lab-sheet';

export type HandwritingFontId =
  | 'shadows'
  | 'bad'
  | 'architects'
  | 'reenie'
  | 'homemade'
  | 'kalam'
  | 'patrick'
  | 'grace'
  | 'caveat'
  | 'indie'
  | 'cedarville'
  | 'gloria'
  | 'dancing'
  | 'satisfy'
  | 'bengali'
  | 'hindi';

export type DiagramKind = 'none' | 'pipeline' | 'cycle' | 'layers' | 'compare';

export type SheetLayoutId = 'classic' | 'spiral-study' | 'boxed-clean' | 'split-chart';

export interface SheetPage {
  id: string;
  pageNumber: number;
  heading: string;
  body: string;
  diagram: DiagramKind;
  diagramTitle?: string;
  diagramLabels?: string[];
  diagramImageUrl?: string;
  diagramCandidates?: string[];
  diagramCaption?: string;
  highlightTerms?: string[];
}

export interface SlidePage {
  id: string;
  title: string;
  subtitle?: string;
  bullets: string[];
  notes: string;
}

export type BlankSheetTemplateId =
  | 'blank-a4'
  | 'college-ruled'
  | 'wide-ruled'
  | 'graph-grid'
  | 'dotted'
  | 'cornell'
  | 'lab-record'
  | 'cover-page'
  | 'index-page';

export interface SavedDocument {
  id: string;
  title: string;
  mode: GeneratorMode;
  level: CollegeLevel;
  subject: string;
  createdAt: string;
  updatedAt: string;
  engineUsed: string;
  // Handwritten config
  inkStyle: InkStyleId;
  paperStyle: PaperStyleId;
  fontId: HandwritingFontId;
  includeDiagrams: boolean;
  showPageNumbers: boolean;
  showOptionalHeader: boolean;
  studentHeaderLine: string;
  organicSlant: number;
  lineSpacing: 'compact' | 'normal' | 'relaxed';
  photoFeel?: boolean;
  sheetLayout?: SheetLayoutId;
  highlightKeywords?: boolean;
  researchSources?: string[];
  dnaProfileId?: string;
  // Multi-page payloads
  pages: SheetPage[];
  slides: SlidePage[];
  blankTemplate: BlankSheetTemplateId;
}

export interface StudentDefaults {
  name: string;
  rollNo: string;
  course: string;
  college: string;
  subject: string;
}

export type AIProviderId = 'offline-smart' | 'gemini' | 'groq' | 'openrouter' | 'ollama';

export interface AISettings {
  provider: AIProviderId;
  apiKey: string;
  model: string;
  ollamaUrl: string;
}

export type PlanTier = 'free' | 'pro';

export interface AccessState {
  tier: PlanTier;
  creditsUsed: number;
  starterCreditsLimit: number;
  lastResetDate: string;
  trialActive: boolean;
  proActivatedAt?: string;
}

export interface UndoSnapshot {
  id: string;
  label: string;
  timestamp: string;
  library: SavedDocument[];
}

export interface AppBackupPayload {
  app: 'EduPanda Assign';
  brand: 'DIBYENDU TECH';
  version: string;
  exportedAt: string;
  library: SavedDocument[];
  studentDefaults: StudentDefaults;
  aiSettings: AISettings;
  access: AccessState;
}
