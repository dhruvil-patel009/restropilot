import { z } from 'zod';
import {
  FLOOR_LAYOUT_ELEMENT_TYPES,
  QR_CARD_BORDER_STYLES,
  QR_CARD_LANGUAGES,
  QR_CARD_PRESETS,
  QR_CARD_SIZES,
  TABLE_SHAPES,
  TABLE_STATUSES,
} from '@restropilot/types';

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

export const tableShapeSchema = z.enum(TABLE_SHAPES);
export const floorLayoutElementTypeSchema = z.enum(FLOOR_LAYOUT_ELEMENT_TYPES);
export const qrCardPresetSchema = z.enum(QR_CARD_PRESETS);
export const qrCardLanguageSchema = z.enum(QR_CARD_LANGUAGES);
export const qrCardSizeSchema = z.enum(QR_CARD_SIZES);
export const qrCardBorderStyleSchema = z.enum(QR_CARD_BORDER_STYLES);

export const restaurantFloorFormSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z
    .string()
    .trim()
    .min(1, 'Floor name is required')
    .max(80, 'Floor name must be at most 80 characters'),
  description: z.string().trim().max(300).optional().default(''),
  displayOrder: z.coerce.number().int().min(0).max(500).default(0),
  canvasWidth: z.coerce.number().int().min(400).max(4000).default(1200),
  canvasHeight: z.coerce.number().int().min(300).max(4000).default(800),
  gridSize: z.coerce.number().int().min(5).max(100).default(20),
  isActive: z.boolean().default(true),
});

export type RestaurantFloorFormValues = z.infer<typeof restaurantFloorFormSchema>;

export const restaurantSectionFormSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  floorId: z.string().uuid('Select a valid floor for this section'),
  name: z
    .string()
    .trim()
    .min(1, 'Section name is required')
    .max(80, 'Section name must be at most 80 characters'),
  description: z.string().trim().max(300).optional().default(''),
  colorHex: z
    .string()
    .trim()
    .regex(HEX_COLOR, 'Use a 6-digit hex color (e.g. #10B981)')
    .default('#10B981'),
  displayOrder: z.coerce.number().int().min(0).max(500).default(0),
  isActive: z.boolean().default(true),
});

export type RestaurantSectionFormValues = z.infer<typeof restaurantSectionFormSchema>;

export const restaurantTableFormSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  floorId: z.string().uuid('Select a floor'),
  sectionId: z.string().uuid().optional().nullable(),
  tableCode: z
    .string()
    .trim()
    .min(1, 'Table number / identifier is required')
    .max(24, 'Table identifier must be at most 24 characters')
    .regex(/^[A-Za-z0-9_-]+$/, 'Use letters, numbers, hyphens or underscores only'),
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name is required')
    .max(60, 'Display name must be at most 60 characters'),
  capacity: z.coerce
    .number()
    .int('Seating capacity must be a whole number')
    .min(1, 'Seating capacity must be at least 1')
    .max(40, 'Seating capacity must be at most 40'),
  shape: tableShapeSchema.default('SQUARE'),
  positionX: z.coerce.number().min(0).max(4000).default(80),
  positionY: z.coerce.number().min(0).max(4000).default(80),
  width: z.coerce.number().min(32).max(600).default(96),
  height: z.coerce.number().min(32).max(600).default(96),
  rotationDeg: z.coerce.number().int().min(-360).max(360).default(0),
  displayOrder: z.coerce.number().int().min(0).max(1000).default(0),
  notes: z.string().trim().max(400).optional().default(''),
  status: z.enum(TABLE_STATUSES).default('AVAILABLE'),
  isActive: z.boolean().default(true),
});

export type RestaurantTableFormValues = z.infer<typeof restaurantTableFormSchema>;

export const bulkCreateTablesFormSchema = z
  .object({
    floorId: z.string().uuid('Select a target floor'),
    sectionId: z.string().uuid().optional().nullable(),
    prefix: z
      .string()
      .trim()
      .min(1, 'Prefix is required (e.g. T)')
      .max(8, 'Prefix must be at most 8 characters')
      .regex(/^[A-Za-z0-9_-]+$/, 'Prefix may contain only letters, numbers, _ and -'),
    startNumber: z.coerce.number().int().min(1).max(999),
    endNumber: z.coerce.number().int().min(1).max(999),
    padWidth: z.coerce.number().int().min(1).max(4).default(2),
    capacity: z.coerce.number().int().min(1).max(40).default(4),
    shape: tableShapeSchema.default('SQUARE'),
  })
  .refine((d) => d.endNumber >= d.startNumber, {
    message: 'End number must be greater than or equal to start number',
    path: ['endNumber'],
  })
  .refine((d) => d.endNumber - d.startNumber + 1 <= 50, {
    message: 'Create up to 50 tables in a single bulk batch',
    path: ['endNumber'],
  });

export type BulkCreateTablesFormValues = z.infer<typeof bulkCreateTablesFormSchema>;

export const duplicateTableFormSchema = z.object({
  sourceTableId: z.string().uuid(),
  newTableCode: z
    .string()
    .trim()
    .min(1, 'New table identifier is required')
    .max(24)
    .regex(/^[A-Za-z0-9_-]+$/, 'Use letters, numbers, hyphens or underscores only'),
  newDisplayName: z.string().trim().max(60).optional().default(''),
});

export type DuplicateTableFormValues = z.infer<typeof duplicateTableFormSchema>;

export const floorLayoutTableNodeSchema = z.object({
  id: z.string().uuid(),
  positionX: z.number().min(0).max(4000),
  positionY: z.number().min(0).max(4000),
  width: z.number().min(32).max(600),
  height: z.number().min(32).max(600),
  rotationDeg: z.number().int().min(-360).max(360),
  shape: tableShapeSchema,
  sectionId: z.string().uuid().nullable().optional(),
});

export const floorLayoutElementNodeSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  elementType: floorLayoutElementTypeSchema,
  label: z.string().trim().min(1).max(80),
  positionX: z.number().min(0).max(4000),
  positionY: z.number().min(0).max(4000),
  width: z.number().min(16).max(1600),
  height: z.number().min(12).max(1600),
  rotationDeg: z.number().int().min(-360).max(360).default(0),
  colorHex: z.string().regex(HEX_COLOR).nullable().optional(),
  zIndex: z.number().int().min(0).max(100).default(1),
});

export const qrCardSettingsSchema = z.object({
  preset: qrCardPresetSchema,
  language: qrCardLanguageSchema,
  heading: z.string().trim().min(1, 'Heading is required').max(64),
  instruction: z.string().trim().min(1, 'Instruction text is required').max(180),
  primaryColor: z.string().regex(HEX_COLOR, 'Invalid primary hex color'),
  accentColor: z.string().regex(HEX_COLOR, 'Invalid accent hex color'),
  backgroundColor: z.string().regex(HEX_COLOR, 'Invalid background hex color'),
  textColor: z.string().regex(HEX_COLOR, 'Invalid text hex color'),
  borderStyle: qrCardBorderStyleSchema,
  cardSize: qrCardSizeSchema,
  customWidthIn: z.coerce.number().min(2).max(12),
  customHeightIn: z.coerce.number().min(2).max(12),
  showLogo: z.boolean(),
  showTableName: z.boolean(),
  showTableCode: z.boolean(),
});

export type QrCardSettingsFormValues = z.infer<typeof qrCardSettingsSchema>;
