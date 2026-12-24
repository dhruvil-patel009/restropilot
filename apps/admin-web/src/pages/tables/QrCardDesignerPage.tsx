import * as React from 'react';
import {
  Download,
  FileText,
  Palette,
  Save,
  Sparkles,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { buildPublicTableQrUrl } from '@restropilot/config';
import { hasPermission } from '@restropilot/permissions';
import {
  QR_CARD_BORDER_STYLES,
  QR_CARD_LANGUAGES,
  QR_CARD_PRESETS,
  QR_CARD_SIZES,
  type QrCardBorderStyle,
  type QrCardLanguage,
  type QrCardPreset,
  type QrCardSettings,
  type QrCardSize,
} from '@restropilot/types';
import {
  QR_CARD_LOCALIZED_COPY,
  QR_CARD_PRESET_THEMES,
  getQrCardLocalizedCopy,
  getQrCardPresetTheme,
} from '@restropilot/utils';
import { qrCardSettingsSchema } from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  QrCodeCardPreview,
  SkeletonLoader,
  Toast,
} from '@restropilot/ui';
import { TableStudioHeader } from '../../components/tables/TableStudioHeader';
import { useTableMutations, useTableStudioBundle } from '../../hooks/useTableData';
import {
  downloadSingleQrPdf,
  downloadSingleQrPng,
  downloadSingleQrSvg,
} from '../../services/qrExportService';

export function QrCardDesignerPage() {
  const permissions = usePermissions();
  const canManage =
    hasPermission(permissions, 'table.qr.manage') || hasPermission(permissions, 'restaurant.update');

  const { data, isLoading, error, refetch } = useTableStudioBundle();
  const mutations = useTableMutations();

  const [draft, setDraft] = React.useState<QrCardSettings | null>(null);
  const [sampleTableId, setSampleTableId] = React.useState<string>('');
  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  React.useEffect(() => {
    if (data && !draft) {
      setDraft(data.qrCardSettings);
    }
  }, [data, draft]);

  const activeTables = React.useMemo(
    () => (data?.tables ?? []).filter((t) => !t.deletedAt),
    [data?.tables]
  );

  React.useEffect(() => {
    if (!sampleTableId && activeTables[0]) {
      setSampleTableId(activeTables[0].id);
    }
  }, [activeTables, sampleTableId]);

  const applyPreset = (preset: QrCardPreset) => {
    const theme = getQrCardPresetTheme(preset);
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            preset,
            primaryColor: theme.primaryColor,
            accentColor: theme.accentColor,
            backgroundColor: theme.backgroundColor,
            textColor: theme.textColor,
            borderStyle: theme.borderStyle,
          }
        : prev
    );
  };

  const applyLanguage = (language: QrCardLanguage) => {
    const copy = getQrCardLocalizedCopy(language);
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            language,
            heading: copy.heading,
            instruction: copy.instruction,
          }
        : prev
    );
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const parsed = qrCardSettingsSchema.safeParse(draft);
    if (!parsed.success) {
      setToast({
        title: 'Invalid QR card styling',
        description: parsed.error.issues[0]?.message,
        tone: 'error',
      });
      return;
    }

    try {
      await mutations.saveQrCardSettings.mutateAsync(parsed.data);
      setToast({
        title: 'Branded QR card template saved',
        description: 'All printable PDFs and PNG exports will now use this layout.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save template.',
        tone: 'error',
      });
    }
  };

  if (isLoading || !draft) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="QR Card Designer"
          description="Customize multilingual tabletop QR cards with brand themes and print sizes."
        />
        <SkeletonLoader className="h-96" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <TableStudioHeader
          title="QR Card Designer"
          description="Customize printable tabletop QR cards."
        />
        <ErrorState
          title="Unable to load QR Card Designer"
          description={error instanceof Error ? error.message : 'Try again.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const sampleTable = activeTables.find((t) => t.id === sampleTableId) ?? activeTables[0];
  const sampleQrToken =
    (sampleTable ? data.activeQrByTableId[sampleTable.id]?.token : null) ??
    sampleTable?.qrToken ??
    'restropilot_sample_preview_token_32chars';

  let sampleQrUrl = `/q/${sampleQrToken}`;
  try {
    sampleQrUrl = buildPublicTableQrUrl(
      sampleQrToken,
      import.meta.env,
      typeof window !== 'undefined' ? window.location.origin : undefined
    );
  } catch {
    // Fallback URL preview
  }

  const floorName = sampleTable?.floorId
    ? data.floors.find((f) => f.id === sampleTable.floorId)?.name ?? sampleTable.floorName
    : sampleTable?.floorName ?? 'Ground Floor';
  const sectionName = sampleTable?.sectionId
    ? data.sections.find((s) => s.id === sampleTable.sectionId)?.name ?? null
    : null;

  const sampleItem = {
    tableId: sampleTable?.id ?? 'sample',
    tableCode: sampleTable?.tableCode ?? 'T01',
    displayName: sampleTable?.displayName ?? 'Table 01',
    floorName,
    sectionName,
    qrUrl: sampleQrUrl,
  };

  return (
    <div className="space-y-6">
      <TableStudioHeader
        title="QR Card Designer"
        description="Craft luxury tabletop standees and stickers with English, Hindi, or Gujarati instructions."
        actions={
          canManage ? (
            <Button
              onClick={(e) => void handleSaveTemplate(e)}
              disabled={mutations.saveQrCardSettings.isPending}
            >
              <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {mutations.saveQrCardSettings.isPending ? 'Saving...' : 'Save Template'}
            </Button>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <form onSubmit={(e) => void handleSaveTemplate(e)} className="space-y-5 lg:col-span-7">
          {/* 4 Original Design Presets */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                Design Presets
              </CardTitle>
              <CardDescription>
                Choose a curated hospitality aesthetic; high-contrast white QR quiet zones stay
                locked for reliable camera scanning.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {QR_CARD_PRESETS.map((presetKey) => {
                const theme = QR_CARD_PRESET_THEMES[presetKey];
                const active = draft.preset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => applyPreset(presetKey)}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      active
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'bg-card hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading text-xs font-bold">{theme.label}</span>
                      <span className="flex items-center gap-1">
                        <span
                          className="h-3 w-3 rounded-full border"
                          style={{ backgroundColor: theme.backgroundColor }}
                        />
                        <span
                          className="h-3 w-3 rounded-full border"
                          style={{ backgroundColor: theme.primaryColor }}
                        />
                        <span
                          className="h-3 w-3 rounded-full border"
                          style={{ backgroundColor: theme.accentColor }}
                        />
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">{theme.description}</p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Typography, Language & Size */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Palette className="h-4 w-4 text-primary" aria-hidden="true" />
                Typography, Localization &amp; Card Dimensions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Card Language</label>
                  <select
                    value={draft.language}
                    onChange={(e) => applyLanguage(e.target.value as QrCardLanguage)}
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    {QR_CARD_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {QR_CARD_LOCALIZED_COPY[lang].languageLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">Border Style</label>
                  <select
                    value={draft.borderStyle}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev ? { ...prev, borderStyle: e.target.value as QrCardBorderStyle } : prev
                      )
                    }
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    {QR_CARD_BORDER_STYLES.map((style) => (
                      <option key={style} value={style}>
                        {style.charAt(0).toUpperCase() + style.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Heading Text</label>
                <input
                  type="text"
                  value={draft.heading}
                  onChange={(e) =>
                    setDraft((prev) => (prev ? { ...prev, heading: e.target.value } : prev))
                  }
                  maxLength={64}
                  className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Scan Instruction Text</label>
                <textarea
                  value={draft.instruction}
                  onChange={(e) =>
                    setDraft((prev) => (prev ? { ...prev, instruction: e.target.value } : prev))
                  }
                  rows={2}
                  maxLength={180}
                  className="w-full rounded-lg border bg-background p-2.5 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Primary Color</label>
                  <input
                    type="color"
                    value={draft.primaryColor}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, primaryColor: e.target.value } : prev))
                    }
                    className="h-9 w-full cursor-pointer rounded border bg-background p-0.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Accent Color</label>
                  <input
                    type="color"
                    value={draft.accentColor}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, accentColor: e.target.value } : prev))
                    }
                    className="h-9 w-full cursor-pointer rounded border bg-background p-0.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Background</label>
                  <input
                    type="color"
                    value={draft.backgroundColor}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev ? { ...prev, backgroundColor: e.target.value } : prev
                      )
                    }
                    className="h-9 w-full cursor-pointer rounded border bg-background p-0.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Text Color</label>
                  <input
                    type="color"
                    value={draft.textColor}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, textColor: e.target.value } : prev))
                    }
                    className="h-9 w-full cursor-pointer rounded border bg-background p-0.5"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Print Card Size</label>
                  <select
                    value={draft.cardSize}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev ? { ...prev, cardSize: e.target.value as QrCardSize } : prev
                      )
                    }
                    className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                  >
                    {QR_CARD_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz === 'custom' ? 'Custom (inches)' : `${sz.replace('x', ' × ')} inches`}
                      </option>
                    ))}
                  </select>
                </div>

                {draft.cardSize === 'custom' ? (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Width (in)</label>
                      <input
                        type="number"
                        step="0.5"
                        min={2}
                        max={12}
                        value={draft.customWidthIn}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, customWidthIn: Number(e.target.value) } : prev
                          )
                        }
                        className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Height (in)</label>
                      <input
                        type="number"
                        step="0.5"
                        min={2}
                        max={12}
                        value={draft.customHeightIn}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, customHeightIn: Number(e.target.value) } : prev
                          )
                        }
                        className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
                      />
                    </div>
                  </>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={draft.showLogo}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, showLogo: e.target.checked } : prev))
                    }
                  />
                  Show restaurant logo
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={draft.showTableName}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev ? { ...prev, showTableName: e.target.checked } : prev
                      )
                    }
                  />
                  Show table name
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={draft.showTableCode}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev ? { ...prev, showTableCode: e.target.checked } : prev
                      )
                    }
                  />
                  Show table identifier
                </label>
              </div>
            </CardContent>
          </Card>
        </form>

        {/* Live Tabletop Card Preview + Export */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Live Card Preview</CardTitle>
                {activeTables.length > 0 ? (
                  <select
                    value={sampleTableId}
                    onChange={(e) => setSampleTableId(e.target.value)}
                    aria-label="Preview table"
                    className="h-8 rounded-md border bg-background px-2 text-xs"
                  >
                    {activeTables.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.displayName} ({t.tableCode})
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <QrCodeCardPreview
                restaurantName={data.restaurant.name}
                logoUrl={data.restaurant.logoUrl}
                tableDisplayName={sampleItem.displayName}
                tableCode={sampleItem.tableCode}
                floorName={sampleItem.floorName}
                sectionName={sampleItem.sectionName}
                qrUrl={sampleItem.qrUrl}
                settings={draft}
              />

              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    void downloadSingleQrPng(sampleItem, {
                      restaurantName: data.restaurant.name,
                      logoUrl: data.restaurant.logoUrl,
                      settings: draft,
                    })
                  }
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Export PNG
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void downloadSingleQrSvg(sampleItem)}
                >
                  Export SVG
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    void downloadSingleQrPdf(sampleItem, {
                      restaurantName: data.restaurant.name,
                      logoUrl: data.restaurant.logoUrl,
                      settings: draft,
                    })
                  }
                >
                  <FileText className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Export PDF
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.description}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </div>
  );
}
