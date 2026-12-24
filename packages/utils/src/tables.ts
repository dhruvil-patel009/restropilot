export type TableQrLanguageKey = 'en' | 'hi' | 'gu';
export type TableQrPresetKey =
  | 'LUXURY_BLACK_GOLD'
  | 'MODERN_EMERALD'
  | 'MINIMAL_IVORY'
  | 'VIBRANT_BRANDING';
export type TableQrBorderStyleKey = 'rounded' | 'sharp' | 'double' | 'minimal';
export type TableQrCardSizeKey = '3x3' | '4x4' | '4x6' | 'custom';
export type TableShapeKey = 'ROUND' | 'SQUARE' | 'RECTANGLE' | 'BOOTH' | 'COUNTER';

export interface TableQrCardCopy {
  languageLabel: string;
  heading: string;
  instruction: string;
  tableLabelPrefix: string;
  poweredBy: string;
}

export interface TableQrCardPresetTheme {
  label: string;
  description: string;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  borderStyle: TableQrBorderStyleKey;
}

export interface TableQrCardConfig {
  preset: TableQrPresetKey;
  language: TableQrLanguageKey;
  heading: string;
  instruction: string;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  borderStyle: TableQrBorderStyleKey;
  cardSize: TableQrCardSizeKey;
  customWidthIn: number;
  customHeightIn: number;
  showLogo: boolean;
  showTableName: boolean;
  showTableCode: boolean;
}

const EN_QR_COPY: TableQrCardCopy = {
  languageLabel: 'English',
  heading: 'SCAN TO VIEW MENU',
  instruction: 'Scan the QR code using your phone camera to explore our menu.',
  tableLabelPrefix: 'Table',
  poweredBy: 'Digital Dining Experience',
};

const HI_QR_COPY: TableQrCardCopy = {
  languageLabel: 'हिन्दी (Hindi)',
  heading: 'मेनू देखने के लिए स्कैन करें',
  instruction: 'हमारा मेनू देखने के लिए अपने फ़ोन के कैमरे से QR कोड स्कैन करें।',
  tableLabelPrefix: 'टेबल',
  poweredBy: 'डिजिटल डाइनिंग अनुभव',
};

const GU_QR_COPY: TableQrCardCopy = {
  languageLabel: 'ગુજરાતી (Gujarati)',
  heading: 'મેનૂ જોવા માટે સ્કેન કરો',
  instruction: 'અમારું મેનૂ જોવા માટે તમારા ફોનના કેમેરાથી QR કોડ સ્કેન કરો.',
  tableLabelPrefix: 'ટેબલ',
  poweredBy: 'ડિજિટલ ડાઇનિંગ અનુભવ',
};

export const QR_CARD_LOCALIZED_COPY = {
  en: EN_QR_COPY,
  hi: HI_QR_COPY,
  gu: GU_QR_COPY,
} as const;

const LUXURY_THEME: TableQrCardPresetTheme = {
  label: 'Luxury Black & Gold',
  description: 'Deep charcoal slate framed with warm metallic gold accents for fine dining.',
  primaryColor: '#111827',
  accentColor: '#D97706',
  backgroundColor: '#18181B',
  textColor: '#F9FAFB',
  borderStyle: 'double',
};

const EMERALD_THEME: TableQrCardPresetTheme = {
  label: 'Modern Emerald',
  description: 'RestroPilot signature emerald hospitality header on crisp ivory card stock.',
  primaryColor: '#065F46',
  accentColor: '#D97706',
  backgroundColor: '#FFFFFF',
  textColor: '#111827',
  borderStyle: 'rounded',
};

const IVORY_THEME: TableQrCardPresetTheme = {
  label: 'Minimal Ivory',
  description: 'Warm archival ivory paper look with understated charcoal typography.',
  primaryColor: '#374151',
  accentColor: '#92400E',
  backgroundColor: '#FAF7F0',
  textColor: '#1F2937',
  borderStyle: 'minimal',
};

const VIBRANT_THEME: TableQrCardPresetTheme = {
  label: 'Vibrant Restaurant Branding',
  description: 'Bold high-contrast saffron-amber badge and crisp scannable white frame.',
  primaryColor: '#047857',
  accentColor: '#EA580C',
  backgroundColor: '#ECFDF5',
  textColor: '#064E3B',
  borderStyle: 'sharp',
};

export const QR_CARD_PRESET_THEMES = {
  LUXURY_BLACK_GOLD: LUXURY_THEME,
  MODERN_EMERALD: EMERALD_THEME,
  MINIMAL_IVORY: IVORY_THEME,
  VIBRANT_BRANDING: VIBRANT_THEME,
} as const;

export const DEFAULT_QR_CARD_SETTINGS: TableQrCardConfig = {
  preset: 'MODERN_EMERALD',
  language: 'en',
  heading: EN_QR_COPY.heading,
  instruction: EN_QR_COPY.instruction,
  primaryColor: EMERALD_THEME.primaryColor,
  accentColor: EMERALD_THEME.accentColor,
  backgroundColor: EMERALD_THEME.backgroundColor,
  textColor: EMERALD_THEME.textColor,
  borderStyle: EMERALD_THEME.borderStyle,
  cardSize: '4x4',
  customWidthIn: 4,
  customHeightIn: 4,
  showLogo: true,
  showTableName: true,
  showTableCode: true,
};

export const TABLE_SHAPE_DEFAULT_DIMENSIONS: Record<
  TableShapeKey,
  { width: number; height: number }
> = {
  ROUND: { width: 96, height: 96 },
  SQUARE: { width: 96, height: 96 },
  RECTANGLE: { width: 136, height: 88 },
  BOOTH: { width: 136, height: 96 },
  COUNTER: { width: 152, height: 56 },
};

export function snapToGrid(value: number, gridSize = 20): number {
  const safeGrid = Math.max(1, gridSize);
  return Math.round(value / safeGrid) * safeGrid;
}

export function generateBulkTableCodes(input: {
  prefix: string;
  startNumber: number;
  endNumber: number;
  padWidth?: number;
}): string[] {
  const cleanPrefix = input.prefix.trim().toUpperCase();
  const pad = Math.max(1, Math.min(4, input.padWidth ?? 2));
  const codes: string[] = [];
  for (let n = input.startNumber; n <= input.endNumber; n += 1) {
    codes.push(`${cleanPrefix}${String(n).padStart(pad, '0')}`);
  }
  return codes;
}

export function getQrCardDimensionsInches(
  size: TableQrCardSizeKey,
  customWidthIn = 4,
  customHeightIn = 4
): { widthIn: number; heightIn: number } {
  switch (size) {
    case '3x3':
      return { widthIn: 3, heightIn: 3 };
    case '4x4':
      return { widthIn: 4, heightIn: 4 };
    case '4x6':
      return { widthIn: 4, heightIn: 6 };
    case 'custom':
    default:
      return {
        widthIn: Math.min(12, Math.max(2, customWidthIn || 4)),
        heightIn: Math.min(12, Math.max(2, customHeightIn || 4)),
      };
  }
}

export function getQrCardPresetTheme(preset: TableQrPresetKey): TableQrCardPresetTheme {
  switch (preset) {
    case 'LUXURY_BLACK_GOLD':
      return LUXURY_THEME;
    case 'MINIMAL_IVORY':
      return IVORY_THEME;
    case 'VIBRANT_BRANDING':
      return VIBRANT_THEME;
    case 'MODERN_EMERALD':
    default:
      return EMERALD_THEME;
  }
}

export function getQrCardLocalizedCopy(language: TableQrLanguageKey): TableQrCardCopy {
  switch (language) {
    case 'hi':
      return HI_QR_COPY;
    case 'gu':
      return GU_QR_COPY;
    case 'en':
    default:
      return EN_QR_COPY;
  }
}

export function normalizeQrCardSettings(raw: unknown): TableQrCardConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_QR_CARD_SETTINGS };
  }
  const obj = raw as Partial<TableQrCardConfig>;
  const preset: TableQrPresetKey =
    obj.preset &&
    (obj.preset === 'LUXURY_BLACK_GOLD' ||
      obj.preset === 'MODERN_EMERALD' ||
      obj.preset === 'MINIMAL_IVORY' ||
      obj.preset === 'VIBRANT_BRANDING')
      ? obj.preset
      : DEFAULT_QR_CARD_SETTINGS.preset;
  const language: TableQrLanguageKey =
    obj.language && (obj.language === 'en' || obj.language === 'hi' || obj.language === 'gu')
      ? obj.language
      : 'en';
  const presetDefaults = getQrCardPresetTheme(preset);
  const copyDefaults = getQrCardLocalizedCopy(language);

  return {
    preset,
    language,
    heading:
      typeof obj.heading === 'string' && obj.heading.trim() ? obj.heading : copyDefaults.heading,
    instruction:
      typeof obj.instruction === 'string' && obj.instruction.trim()
        ? obj.instruction
        : copyDefaults.instruction,
    primaryColor:
      typeof obj.primaryColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.primaryColor)
        ? obj.primaryColor
        : presetDefaults.primaryColor,
    accentColor:
      typeof obj.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.accentColor)
        ? obj.accentColor
        : presetDefaults.accentColor,
    backgroundColor:
      typeof obj.backgroundColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.backgroundColor)
        ? obj.backgroundColor
        : presetDefaults.backgroundColor,
    textColor:
      typeof obj.textColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.textColor)
        ? obj.textColor
        : presetDefaults.textColor,
    borderStyle:
      obj.borderStyle &&
      (obj.borderStyle === 'rounded' ||
        obj.borderStyle === 'sharp' ||
        obj.borderStyle === 'double' ||
        obj.borderStyle === 'minimal')
        ? obj.borderStyle
        : presetDefaults.borderStyle,
    cardSize:
      obj.cardSize &&
      (obj.cardSize === '3x3' ||
        obj.cardSize === '4x4' ||
        obj.cardSize === '4x6' ||
        obj.cardSize === 'custom')
        ? obj.cardSize
        : DEFAULT_QR_CARD_SETTINGS.cardSize,
    customWidthIn:
      typeof obj.customWidthIn === 'number' && Number.isFinite(obj.customWidthIn)
        ? Math.min(12, Math.max(2, obj.customWidthIn))
        : 4,
    customHeightIn:
      typeof obj.customHeightIn === 'number' && Number.isFinite(obj.customHeightIn)
        ? Math.min(12, Math.max(2, obj.customHeightIn))
        : 4,
    showLogo: obj.showLogo !== false,
    showTableName: obj.showTableName !== false,
    showTableCode: obj.showTableCode !== false,
  };
}
