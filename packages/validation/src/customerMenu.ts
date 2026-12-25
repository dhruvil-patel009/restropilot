import { z } from 'zod';
import {
  CUSTOMER_MENU_DISPLAY_STYLES,
  CUSTOMER_MENU_LANGUAGES,
} from '@restropilot/types';

export const customerMenuLanguageSchema = z.enum(CUSTOMER_MENU_LANGUAGES);
export const customerMenuDisplayStyleSchema = z.enum(CUSTOMER_MENU_DISPLAY_STYLES);

export const menuTranslationEntrySchema = z.object({
  name: z.string().trim().max(120).optional().default(''),
  description: z.string().trim().max(500).optional().default(''),
});

export const menuTranslationsMapSchema = z
  .object({
    en: menuTranslationEntrySchema.optional(),
    hi: menuTranslationEntrySchema.optional(),
    gu: menuTranslationEntrySchema.optional(),
  })
  .optional()
  .default({});

export const customerMenuSettingsSchema = z.object({
  isPublicMenuEnabled: z.boolean().default(true),
  showWelcomeScreen: z.boolean().default(true),
  welcomeMessage: z.string().trim().max(240).optional().default(''),
  defaultLanguage: customerMenuLanguageSchema.default('en'),
  supportedLanguages: z
    .array(customerMenuLanguageSchema)
    .min(1, 'Select at least one customer language')
    .default(['en', 'hi', 'gu']),
  showPublicContact: z.boolean().default(true),
  showPublicAddress: z.boolean().default(true),
  displayStyle: customerMenuDisplayStyleSchema.default('GRID'),
  showFeaturedSection: z.boolean().default(true),
  showBestsellersSection: z.boolean().default(true),
  showChefRecommendedSection: z.boolean().default(true),
  promotionalBannerEnabled: z.boolean().default(false),
  promotionalBannerText: z.string().trim().max(180).optional().default(''),
  allowCallWaiter: z.boolean().default(true),
  allowRequestWater: z.boolean().default(true),
  allowRequestAssistance: z.boolean().default(true),
  allowBillRequest: z.boolean().default(true),
  allowSpecialInstructions: z.boolean().default(true),
  publicPolicies: z.string().trim().max(500).optional().default(''),
});

export type CustomerMenuSettingsFormValues = z.infer<typeof customerMenuSettingsSchema>;

export const customerSpecialInstructionSchema = z
  .string()
  .trim()
  .max(200, 'Instructions must be at most 200 characters');
