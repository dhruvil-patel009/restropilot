import type { TableStatus } from './index';

export const TABLE_SHAPES = ['ROUND', 'SQUARE', 'RECTANGLE', 'BOOTH', 'COUNTER'] as const;
export type TableShape = (typeof TABLE_SHAPES)[number];

export const FLOOR_LAYOUT_ELEMENT_TYPES = [
  'ENTRANCE',
  'EXIT',
  'KITCHEN',
  'SERVICE_COUNTER',
  'RECEPTION',
  'DECORATIVE_WALL',
] as const;
export type FloorLayoutElementType = (typeof FLOOR_LAYOUT_ELEMENT_TYPES)[number];

export const QR_CARD_PRESETS = [
  'LUXURY_BLACK_GOLD',
  'MODERN_EMERALD',
  'MINIMAL_IVORY',
  'VIBRANT_BRANDING',
] as const;
export type QrCardPreset = (typeof QR_CARD_PRESETS)[number];

export const QR_CARD_LANGUAGES = ['en', 'hi', 'gu'] as const;
export type QrCardLanguage = (typeof QR_CARD_LANGUAGES)[number];

export const QR_CARD_SIZES = ['3x3', '4x4', '4x6', 'custom'] as const;
export type QrCardSize = (typeof QR_CARD_SIZES)[number];

export const QR_CARD_BORDER_STYLES = ['rounded', 'sharp', 'double', 'minimal'] as const;
export type QrCardBorderStyle = (typeof QR_CARD_BORDER_STYLES)[number];

export interface QrCardSettings {
  preset: QrCardPreset;
  language: QrCardLanguage;
  heading: string;
  instruction: string;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  borderStyle: QrCardBorderStyle;
  cardSize: QrCardSize;
  customWidthIn: number;
  customHeightIn: number;
  showLogo: boolean;
  showTableName: boolean;
  showTableCode: boolean;
}

export interface RestaurantFloor {
  id: string;
  restaurantId: string;
  name: string;
  description: string | null;
  displayOrder: number;
  canvasWidth: number;
  canvasHeight: number;
  gridSize: number;
  version: number;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RestaurantSection {
  id: string;
  restaurantId: string;
  floorId: string;
  name: string;
  description: string | null;
  colorHex: string;
  displayOrder: number;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RestaurantTableRecord {
  id: string;
  restaurantId: string;
  floorId: string | null;
  sectionId: string | null;
  tableCode: string;
  displayName: string;
  capacity: number;
  floorName: string | null;
  shape: TableShape;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  rotationDeg: number;
  displayOrder: number;
  notes: string | null;
  status: TableStatus;
  qrToken: string;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FloorLayoutElement {
  id: string;
  restaurantId: string;
  floorId: string;
  elementType: FloorLayoutElementType;
  label: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  rotationDeg: number;
  colorHex: string | null;
  zIndex: number;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TableQrCodeRecord {
  id: string;
  restaurantId: string;
  tableId: string;
  token: string;
  tokenVersion: number;
  isActive: boolean;
  label: string | null;
  generatedBy: string | null;
  generatedAt: string;
  deactivatedBy: string | null;
  deactivatedAt: string | null;
  deactivationReason: string | null;
  lastScannedAt: string | null;
  scanCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TableStatusHistoryEntry {
  id: string;
  restaurantId: string;
  tableId: string;
  previousStatus: TableStatus;
  newStatus: TableStatus;
  changedBy: string | null;
  changedAt: string;
  reason: string | null;
}

export type PublicQrResolutionStatus =
  | 'VALID'
  | 'INVALID'
  | 'INACTIVE_QR'
  | 'REGENERATED'
  | 'INACTIVE_TABLE'
  | 'INACTIVE_RESTAURANT'
  | 'RATE_LIMITED';

export interface PublicQrResolutionResult {
  status: PublicQrResolutionStatus;
  message: string;
  restaurant?: {
    publicName: string;
    tagline: string | null;
    logoUrl: string | null;
    primaryColor: string;
    accentColor: string;
    menuTheme: string;
  };
  table?: {
    displayName: string;
    tableCode: string;
    floorName: string | null;
    sectionName: string | null;
  };
}
