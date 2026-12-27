import * as React from 'react';
import {
  Bell,
  Boxes,
  Building2,
  Check,
  ChefHat,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  Monitor,
  Moon,
  Palette,
  Percent,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  CUSTOMER_MENU_DISPLAY_STYLES,
  CUSTOMER_MENU_LANGUAGES,
  INVENTORY_CONSUMPTION_TRIGGERS,
  INVENTORY_SHORTAGE_POLICIES,
  INVENTORY_VALUATION_METHODS,
  KITCHEN_DISPLAY_DENSITIES,
  KITCHEN_PAPER_SIZES,
  KITCHEN_ROUTING_MODES,
  type CustomerMenuDisplayStyle,
  type CustomerMenuLanguage,
  type InventoryConsumptionTrigger,
  type InventoryLocationRecord,
  type InventoryShortagePolicy,
  type InventoryValuationMethod,
  type KitchenDisplayDensity,
  type KitchenPaperSize,
  type KitchenRoutingMode,
  type OperatingDaySchedule,
} from '@restropilot/types';
import {
  DEFAULT_CUSTOMER_MENU_SETTINGS,
  DEFAULT_INVENTORY_SETTINGS,
  DEFAULT_KITCHEN_SETTINGS,
  DEFAULT_ORDERING_SETTINGS,
  formatCurrencyFromPaise,
  isRestaurantOpenAt,
  normalizeCustomerMenuSettings,
  normalizeOrderingSettings,
} from '@restropilot/utils';
import {
  brandingSettingsSchema,
  businessProfileSchema,
  customerMenuSettingsSchema,
  inventorySettingsFormSchema,
  invoiceSettingsSchema,
  kitchenSettingsFormSchema,
  operatingDaySchema,
  orderingPolicySettingsSchema,
  regionalSettingsSchema,
  specialHoursSchema,
  staffSettingsFormSchema,
  taxSettingsSchema,
} from '@restropilot/validation';
import {
  BrandingPreview,
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ColorPicker,
  ErrorState,
  ImageUpload,
  InvoicePreview,
  ORBIT_THEME_PRESETS,
  PageHeader,
  PreferenceToggle,
  SaveChangesBar,
  SettingsLayout,
  SettingsNavigation,
  SettingsSection,
  SetupProgressCard,
  SkeletonLoader,
  StatusBadge,
  TaxSettingsForm,
  Toast,
  WeeklyHoursEditor,
  useTheme,
  type SettingsNavItem,
  type SetupChecklistItem,
  type Theme,
} from '@restropilot/ui';
import { useSettingsBundle, useSettingsMutations } from '../hooks/useSettingsData';
import { uploadBrandingAsset } from '../services/settingsService';

const SETTINGS_NAV: SettingsNavItem[] = [
  { id: 'overview', label: 'Business Studio', icon: <Sparkles className="h-4 w-4" />, group: 'Workspace' },
  { id: 'profile', label: 'Business Profile', icon: <Building2 className="h-4 w-4" />, group: 'Workspace' },
  { id: 'branding', label: 'Branding Studio', icon: <Palette className="h-4 w-4" />, group: 'Workspace' },
  { id: 'operating-hours', label: 'Operating Hours', icon: <Clock className="h-4 w-4" />, group: 'Workspace' },
  { id: 'customer-menu', label: 'Customer Menu', icon: <Smartphone className="h-4 w-4" />, group: 'Guest & Ordering' },
  { id: 'orders', label: 'Order Preferences', icon: <ShoppingBag className="h-4 w-4" />, group: 'Guest & Ordering' },
  { id: 'kitchen', label: 'Kitchen & KDS', icon: <ChefHat className="h-4 w-4" />, group: 'Guest & Ordering' },
  { id: 'staff', label: 'Staff & Waiters', icon: <Users className="h-4 w-4" />, group: 'Guest & Ordering' },
  { id: 'inventory', label: 'Inventory & Recipes', icon: <Boxes className="h-4 w-4" />, group: 'Guest & Ordering' },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" />, group: 'Guest & Ordering' },
  { id: 'regional', label: 'Regional & Language', icon: <Globe className="h-4 w-4" />, group: 'Tax & Commerce' },
  { id: 'tax', label: 'GST & Tax', icon: <Percent className="h-4 w-4" />, group: 'Tax & Commerce' },
  { id: 'invoice', label: 'Invoice & Receipt', icon: <Receipt className="h-4 w-4" />, group: 'Tax & Commerce' },
  { id: 'payments', label: 'Payment Settings', icon: <QrCode className="h-4 w-4" />, group: 'Tax & Commerce' },
  { id: 'subscription', label: 'Subscription', icon: <CreditCard className="h-4 w-4" />, group: 'Tax & Commerce' },
  { id: 'appearance', label: 'Orbit Appearance', icon: <Palette className="h-4 w-4" />, group: 'Orbit OS' },
  { id: 'security', label: 'Security & RBAC', icon: <ShieldCheck className="h-4 w-4" />, group: 'Orbit OS' },
];

export function SettingsStudioPage() {
  const { section = 'overview' } = useParams();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const { theme, themePreset, setTheme, setThemePreset } = useTheme();
  const canEdit = hasPermission(permissions, 'restaurant.update');
  const canManageKitchen = hasPermission(permissions, 'kitchen.settings.manage');
  const canManageStaffSettings = hasPermission(permissions, 'staff.settings.manage');
  const canManageInventorySettings = hasPermission(permissions, 'inventory.settings.manage');

  const { data, isLoading, error, refetch } = useSettingsBundle();
  const m = useSettingsMutations();
  const [toast, setToast] = React.useState<{ title: string; desc: string; tone: 'success' | 'error' } | null>(null);

  // Local editable states synced from bundle
  const [profileForm, setProfileForm] = React.useState({
    name: '',
    legalName: '',
    businessType: 'RESTAURANT',
    description: '',
    tagline: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    addressLine: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    gstin: '',
    fssaiNumber: '',
    websiteUrl: '',
    instagramHandle: '',
  });
  const [brandingForm, setBrandingForm] = React.useState({
    logoPath: null as string | null,
    coverPath: null as string | null,
    logoUrl: null as string | null,
    coverUrl: null as string | null,
    primaryColor: '#16A34A',
    accentColor: '#4ADE80',
    menuTheme: 'emerald' as 'emerald' | 'minimal' | 'warm',
    tagline: '',
  });
  const [uploadingAsset, setUploadingAsset] = React.useState<'logo' | 'cover' | null>(null);
  const [hoursState, setHoursState] = React.useState<OperatingDaySchedule[]>([]);
  const [specialForm, setSpecialForm] = React.useState({
    specialDate: '',
    label: '',
    isClosed: true,
    open: '10:00',
    close: '20:00',
  });
  const [regionalForm, setRegionalForm] = React.useState({
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    defaultLanguage: 'en' as 'en' | 'gu' | 'hi',
    dateFormat: 'DD/MM/YYYY' as 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD',
    timeFormat: '12h' as '12h' | '24h',
  });
  const [taxForm, setTaxForm] = React.useState({
    gstEnabled: false,
    gstin: '',
    gstLegalName: '',
    gstRegisteredAddress: '',
    taxRateBps: 500,
    serviceChargeBps: 0,
    taxInclusive: false,
  });
  const [invoiceForm, setInvoiceForm] = React.useState({
    invoicePrefix: 'INV',
    receiptHeader: '',
    receiptFooter: '',
    showLogoOnReceipt: true,
    showContactOnReceipt: true,
    showTaxOnReceipt: true,
    thankYouMessage: 'Thank you for dining with us!',
    paperSize: '80mm' as '58mm' | '80mm',
    a4InvoiceEnabled: true,
  });
  const [orderForm, setOrderForm] = React.useState({
    ...DEFAULT_ORDERING_SETTINGS,
  });
  const [notifForm, setNotifForm] = React.useState({
    notifyNewOrder: true,
    notifyWaiterRequest: true,
    notifyFoodReady: true,
    notifyBillRequest: true,
    notifyLowStock: true,
    notifySubscriptionExpiry: true,
    soundEnabled: true,
  });
  const [customerMenuForm, setCustomerMenuForm] = React.useState({
    ...DEFAULT_CUSTOMER_MENU_SETTINGS,
  });
  const [kitchenForm, setKitchenForm] = React.useState<{
    defaultStationId: string | null;
    ticketDisplayDensity: KitchenDisplayDensity;
    defaultPrepMinutes: number;
    delayWarningMinutes: number;
    urgentDelayMinutes: number;
    soundAlertsEnabled: boolean;
    autoPrintOnAccept: boolean;
    defaultPaperSize: KitchenPaperSize;
    routingMode: KitchenRoutingMode;
    foodReadyDisplayEnabled: boolean;
    kitchenThemePreference: 'orbit-dark' | 'ivory-luxe' | 'midnight-ocean' | 'royal-graphite' | 'system';
  }>({
    defaultStationId: DEFAULT_KITCHEN_SETTINGS.defaultStationId,
    ticketDisplayDensity: DEFAULT_KITCHEN_SETTINGS.ticketDisplayDensity,
    defaultPrepMinutes: DEFAULT_KITCHEN_SETTINGS.defaultPrepMinutes,
    delayWarningMinutes: DEFAULT_KITCHEN_SETTINGS.delayWarningMinutes,
    urgentDelayMinutes: DEFAULT_KITCHEN_SETTINGS.urgentDelayMinutes,
    soundAlertsEnabled: DEFAULT_KITCHEN_SETTINGS.soundAlertsEnabled,
    autoPrintOnAccept: DEFAULT_KITCHEN_SETTINGS.autoPrintOnAccept,
    defaultPaperSize: DEFAULT_KITCHEN_SETTINGS.defaultPaperSize,
    routingMode: DEFAULT_KITCHEN_SETTINGS.routingMode,
    foodReadyDisplayEnabled: DEFAULT_KITCHEN_SETTINGS.foodReadyDisplayEnabled,
    kitchenThemePreference: DEFAULT_KITCHEN_SETTINGS.kitchenThemePreference,
  });
  const [staffForm, setStaffForm] = React.useState<{
    autoRouteRequestsToAssignedWaiter: boolean;
    fallbackUnassignedToManagers: boolean;
    allowWaiterSelfAvailability: boolean;
    allowStaffSelfCheckIn: boolean;
    allowMultiPrimaryTableAssignment: boolean;
    defaultShiftHours: number;
    breakGraceMinutes: number;
    soundAlertsWaiterEnabled: boolean;
    waiterThemePreference:
      | 'orbit-dark'
      | 'ivory-luxe'
      | 'midnight-ocean'
      | 'royal-graphite'
      | 'system';
  }>({
    autoRouteRequestsToAssignedWaiter: true,
    fallbackUnassignedToManagers: true,
    allowWaiterSelfAvailability: true,
    allowStaffSelfCheckIn: true,
    allowMultiPrimaryTableAssignment: false,
    defaultShiftHours: 8,
    breakGraceMinutes: 15,
    soundAlertsWaiterEnabled: true,
    waiterThemePreference: 'system',
  });
  const [inventoryForm, setInventoryForm] = React.useState<{
    defaultLocationId: string | null;
    defaultValuationMethod: InventoryValuationMethod;
    lowStockThresholdMultiplier: number;
    expiryWarningDays: number;
    autoConsumptionEnabled: boolean;
    consumptionTrigger: InventoryConsumptionTrigger;
    reserveStockOnOrderAccept: boolean;
    insufficientStockPolicy: InventoryShortagePolicy;
    batchTrackingDefault: boolean;
    purchaseApprovalRequired: boolean;
    notifyLowStockEnabled: boolean;
    notifyExpiryEnabled: boolean;
    notifyUnmappedRecipeEnabled: boolean;
  }>({
    defaultLocationId: DEFAULT_INVENTORY_SETTINGS.defaultLocationId,
    defaultValuationMethod: DEFAULT_INVENTORY_SETTINGS.defaultValuationMethod,
    lowStockThresholdMultiplier: DEFAULT_INVENTORY_SETTINGS.lowStockThresholdMultiplier,
    expiryWarningDays: DEFAULT_INVENTORY_SETTINGS.expiryWarningDays,
    autoConsumptionEnabled: DEFAULT_INVENTORY_SETTINGS.autoConsumptionEnabled,
    consumptionTrigger: DEFAULT_INVENTORY_SETTINGS.consumptionTrigger,
    reserveStockOnOrderAccept: DEFAULT_INVENTORY_SETTINGS.reserveStockOnOrderAccept,
    insufficientStockPolicy: DEFAULT_INVENTORY_SETTINGS.insufficientStockPolicy,
    batchTrackingDefault: DEFAULT_INVENTORY_SETTINGS.batchTrackingDefault,
    purchaseApprovalRequired: DEFAULT_INVENTORY_SETTINGS.purchaseApprovalRequired,
    notifyLowStockEnabled: DEFAULT_INVENTORY_SETTINGS.notifyLowStockEnabled,
    notifyExpiryEnabled: DEFAULT_INVENTORY_SETTINGS.notifyExpiryEnabled,
    notifyUnmappedRecipeEnabled: DEFAULT_INVENTORY_SETTINGS.notifyUnmappedRecipeEnabled,
  });
  const [dirty, setDirty] = React.useState(false);

  React.useEffect(() => {
    if (!data) return;
    const r = data.restaurant;
    const s = data.settings;
    const social = (r.social_links as { instagram?: string } | null) ?? {};

    setProfileForm({
      name: r.name,
      legalName: r.legal_name ?? '',
      businessType: r.business_type,
      description: r.description ?? '',
      tagline: r.tagline ?? '',
      contactName: r.contact_name ?? '',
      contactEmail: r.contact_email ?? '',
      contactPhone: r.contact_phone ?? '',
      addressLine: r.address_line ?? '',
      city: r.city ?? '',
      state: r.state ?? '',
      postalCode: r.postal_code ?? '',
      country: r.country,
      gstin: r.gstin ?? '',
      fssaiNumber: r.fssai_number ?? '',
      websiteUrl: r.website_url ?? '',
      instagramHandle: social.instagram ?? '',
    });
    setBrandingForm({
      logoPath: s?.logo_path ?? null,
      coverPath: s?.cover_path ?? null,
      logoUrl: data.logoUrl,
      coverUrl: data.coverUrl,
      primaryColor: s?.primary_color ?? '#16A34A',
      accentColor: s?.accent_color ?? '#4ADE80',
      menuTheme: (s?.menu_theme as 'emerald' | 'minimal' | 'warm') ?? 'emerald',
      tagline: r.tagline ?? '',
    });
    setHoursState(data.weeklyHours);
    setRegionalForm({
      currency: r.currency,
      timezone: r.timezone,
      defaultLanguage: (s?.default_language as 'en' | 'gu' | 'hi') ?? 'en',
      dateFormat: (s?.date_format as 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD') ?? 'DD/MM/YYYY',
      timeFormat: (s?.time_format as '12h' | '24h') ?? '12h',
    });
    setTaxForm({
      gstEnabled: s?.gst_enabled ?? false,
      gstin: r.gstin ?? '',
      gstLegalName: s?.gst_legal_name ?? '',
      gstRegisteredAddress: s?.gst_registered_address ?? '',
      taxRateBps: s?.tax_rate_bps ?? 500,
      serviceChargeBps: s?.service_charge_bps ?? 0,
      taxInclusive: s?.tax_inclusive ?? false,
    });
    setInvoiceForm({
      invoicePrefix: s?.invoice_prefix ?? 'INV',
      receiptHeader: s?.receipt_header ?? '',
      receiptFooter: s?.receipt_footer ?? '',
      showLogoOnReceipt: s?.show_logo_on_receipt ?? true,
      showContactOnReceipt: s?.show_contact_on_receipt ?? true,
      showTaxOnReceipt: s?.show_tax_on_receipt ?? true,
      thankYouMessage: s?.thank_you_message ?? 'Thank you for dining with us!',
      paperSize: (s?.paper_size as '58mm' | '80mm') ?? '80mm',
      a4InvoiceEnabled: s?.a4_invoice_enabled ?? true,
    });
    setOrderForm(normalizeOrderingSettings(s?.ordering_settings, s));
    setNotifForm({
      notifyNewOrder: s?.notify_new_order ?? true,
      notifyWaiterRequest: s?.notify_waiter_request ?? true,
      notifyFoodReady: s?.notify_food_ready ?? true,
      notifyBillRequest: s?.notify_bill_request ?? true,
      notifyLowStock: s?.notify_low_stock ?? true,
      notifySubscriptionExpiry: s?.notify_subscription_expiry ?? true,
      soundEnabled: s?.sound_enabled ?? true,
    });
    setCustomerMenuForm(normalizeCustomerMenuSettings(s?.customer_menu_settings, s));
    const ksData = (data as { kitchenSettings?: typeof kitchenForm } | undefined)?.kitchenSettings;
    if (ksData) {
      setKitchenForm({
        defaultStationId: ksData.defaultStationId ?? null,
        ticketDisplayDensity: ksData.ticketDisplayDensity ?? 'COMFORTABLE',
        defaultPrepMinutes: ksData.defaultPrepMinutes ?? 15,
        delayWarningMinutes: ksData.delayWarningMinutes ?? 12,
        urgentDelayMinutes: ksData.urgentDelayMinutes ?? 20,
        soundAlertsEnabled: ksData.soundAlertsEnabled ?? true,
        autoPrintOnAccept: ksData.autoPrintOnAccept ?? false,
        defaultPaperSize: ksData.defaultPaperSize ?? '80mm',
        routingMode: ksData.routingMode ?? 'ITEM_THEN_CATEGORY_THEN_FALLBACK',
        foodReadyDisplayEnabled: ksData.foodReadyDisplayEnabled ?? false,
        kitchenThemePreference: ksData.kitchenThemePreference ?? 'orbit-dark',
      });
    }
    const ssData = (data as { staffSettings?: typeof staffForm } | undefined)?.staffSettings;
    if (ssData) {
      setStaffForm({
        autoRouteRequestsToAssignedWaiter: ssData.autoRouteRequestsToAssignedWaiter ?? true,
        fallbackUnassignedToManagers: ssData.fallbackUnassignedToManagers ?? true,
        allowWaiterSelfAvailability: ssData.allowWaiterSelfAvailability ?? true,
        allowStaffSelfCheckIn: ssData.allowStaffSelfCheckIn ?? true,
        allowMultiPrimaryTableAssignment: ssData.allowMultiPrimaryTableAssignment ?? false,
        defaultShiftHours: ssData.defaultShiftHours ?? 8,
        breakGraceMinutes: ssData.breakGraceMinutes ?? 15,
        soundAlertsWaiterEnabled: ssData.soundAlertsWaiterEnabled ?? true,
        waiterThemePreference: ssData.waiterThemePreference ?? 'system',
      });
    }
    const invData = (data as { inventorySettings?: typeof inventoryForm } | undefined)
      ?.inventorySettings;
    if (invData) {
      setInventoryForm({
        defaultLocationId: invData.defaultLocationId ?? null,
        defaultValuationMethod: invData.defaultValuationMethod ?? 'WEIGHTED_AVERAGE',
        lowStockThresholdMultiplier: invData.lowStockThresholdMultiplier ?? 1,
        expiryWarningDays: invData.expiryWarningDays ?? 7,
        autoConsumptionEnabled: invData.autoConsumptionEnabled ?? true,
        consumptionTrigger: invData.consumptionTrigger ?? 'ON_PREP_START',
        reserveStockOnOrderAccept: invData.reserveStockOnOrderAccept ?? false,
        insufficientStockPolicy: invData.insufficientStockPolicy ?? 'ALLOW_SHORTAGE_WARNING',
        batchTrackingDefault: invData.batchTrackingDefault ?? false,
        purchaseApprovalRequired: invData.purchaseApprovalRequired ?? false,
        notifyLowStockEnabled: invData.notifyLowStockEnabled ?? true,
        notifyExpiryEnabled: invData.notifyExpiryEnabled ?? true,
        notifyUnmappedRecipeEnabled: invData.notifyUnmappedRecipeEnabled ?? true,
      });
    }
    setDirty(false);
  }, [data]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <SkeletonLoader lines={6} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Business Studio"
        description={error instanceof Error ? error.message : 'Check your workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const checklist: SetupChecklistItem[] = [
    { id: 'profile', label: 'Business Profile', completed: Boolean(data.restaurant.address_line && data.restaurant.contact_phone) },
    { id: 'branding', label: 'Branding Studio', completed: Boolean(data.settings?.logo_path || data.restaurant.tagline) },
    { id: 'hours', label: 'Operating Hours', completed: data.weeklyHours.some((d) => d.isOpen) },
    { id: 'regional', label: 'Regional Settings', completed: Boolean(data.restaurant.timezone && data.restaurant.currency) },
    { id: 'tax', label: 'GST & Tax Config', completed: Boolean(data.settings) },
    { id: 'invoice', label: 'Invoice & Receipt', completed: Boolean(data.settings?.invoice_prefix) },
  ];

  const isOpenNow = isRestaurantOpenAt(
    hoursState,
    data.specialHours,
    data.restaurant.timezone
  );

  const handleSaveSection = async () => {
    try {
      if (section === 'profile') {
        const parsed = businessProfileSchema.parse(profileForm);
        await m.saveBusinessProfile.mutateAsync({
          expectedVersion: data.restaurant.version,
          values: parsed,
        });
      } else if (section === 'branding') {
        const parsed = brandingSettingsSchema.parse({
          primaryColor: brandingForm.primaryColor,
          accentColor: brandingForm.accentColor,
          menuTheme: brandingForm.menuTheme,
          tagline: brandingForm.tagline,
        });
        await m.saveBranding.mutateAsync({
          logoPath: brandingForm.logoPath,
          coverPath: brandingForm.coverPath,
          primaryColor: parsed.primaryColor,
          accentColor: parsed.accentColor,
          menuTheme: parsed.menuTheme,
          tagline: parsed.tagline,
          previousLogoPath: data.settings?.logo_path ?? null,
          previousCoverPath: data.settings?.cover_path ?? null,
        });
      } else if (section === 'operating-hours') {
        for (const day of hoursState) {
          operatingDaySchema.parse(day);
        }
        await m.saveOperatingHours.mutateAsync(hoursState);
      } else if (section === 'regional') {
        const parsed = regionalSettingsSchema.parse(regionalForm);
        await m.saveRegional.mutateAsync(parsed);
      } else if (section === 'tax') {
        const parsed = taxSettingsSchema.parse(taxForm);
        await m.saveTax.mutateAsync(parsed);
      } else if (section === 'invoice') {
        const parsed = invoiceSettingsSchema.parse(invoiceForm);
        await m.saveInvoice.mutateAsync(parsed);
      } else if (section === 'orders') {
        const parsed = orderingPolicySettingsSchema.parse(orderForm);
        await m.saveOrders.mutateAsync(parsed);
      } else if (section === 'notifications') {
        await m.saveNotifications.mutateAsync(notifForm);
      } else if (section === 'customer-menu') {
        const parsed = customerMenuSettingsSchema.parse(customerMenuForm);
        await m.saveCustomerMenu.mutateAsync(parsed);
      } else if (section === 'kitchen' && m.saveKitchenSettings) {
        const parsed = kitchenSettingsFormSchema.parse(kitchenForm);
        await m.saveKitchenSettings.mutateAsync(parsed);
      } else if (section === 'staff' && m.saveStaffSettings) {
        const parsed = staffSettingsFormSchema.parse(staffForm);
        await m.saveStaffSettings.mutateAsync(parsed);
      } else if (section === 'inventory' && m.saveInventorySettings) {
        const parsed = inventorySettingsFormSchema.parse(inventoryForm);
        await m.saveInventorySettings.mutateAsync(parsed);
      }
      setDirty(false);
      setToast({ title: 'Settings saved', desc: 'Configuration updated and audited.', tone: 'success' });
    } catch (err) {
      setToast({
        title: 'Save failed',
        desc: err instanceof Error ? err.message : 'Please check your inputs.',
        tone: 'error',
      });
    }
  };

  const handleUploadAsset = async (kind: 'logo' | 'cover', file: File) => {
    setUploadingAsset(kind);
    try {
      const uploaded = await uploadBrandingAsset(data.restaurant.id, kind, file);
      setBrandingForm((prev) => ({
        ...prev,
        ...(kind === 'logo'
          ? { logoPath: uploaded.path, logoUrl: uploaded.signedUrl }
          : { coverPath: uploaded.path, coverUrl: uploaded.signedUrl }),
      }));
      setDirty(true);
      setToast({
        title: 'Asset uploaded',
        desc: 'Click Save Changes to persist and clean up the previous image.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Upload failed',
        desc: err instanceof Error ? err.message : 'Unable to upload asset.',
        tone: 'error',
      });
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleAddSpecialHours = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const intervals = specialForm.isClosed
        ? []
        : [{ open: specialForm.open, close: specialForm.close }];
      const parsed = specialHoursSchema.parse({
        specialDate: specialForm.specialDate,
        label: specialForm.label,
        isClosed: specialForm.isClosed,
        intervals,
      });
      await m.saveSpecialHours.mutateAsync(parsed);
      setSpecialForm({ specialDate: '', label: '', isClosed: true, open: '10:00', close: '20:00' });
      setToast({ title: 'Special hours saved', desc: 'Holiday override recorded.', tone: 'success' });
    } catch (err) {
      setToast({
        title: 'Invalid special hours',
        desc: err instanceof Error ? err.message : 'Unable to save special date.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Admin', onClick: () => navigate('/dashboard') }, { label: 'Business Studio' }]} />

      <PageHeader
        title="RestroPilot — Business Studio"
        description={`Configure ${data.restaurant.name} (${data.restaurant.slug})`}
        badge={
          <div className="flex items-center gap-2">
            <StatusBadge label={isOpenNow ? 'Open Now' : 'Currently Closed'} tone={isOpenNow ? 'success' : 'neutral'} />
            {!canEdit ? <StatusBadge label="Read-Only (Manager)" tone="warning" /> : null}
          </div>
        }
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate('/onboarding')}>
            Open Setup Wizard
          </Button>
        }
      />

      <SettingsLayout
        navigation={
          <SettingsNavigation
            items={SETTINGS_NAV}
            activeId={section}
            onSelect={(id) => navigate(id === 'overview' ? '/settings' : `/settings/${id}`)}
          />
        }
      >
        {section === 'overview' ? (
          <div className="space-y-6">
            <SetupProgressCard items={checklist} onResume={() => navigate('/onboarding')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Restaurant Identity</CardTitle>
                  <CardDescription>Immutable slug: {data.restaurant.slug}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-1 text-xs">
                  <p>Display Name: <strong>{data.restaurant.name}</strong></p>
                  <p>Timezone: <strong>{data.restaurant.timezone}</strong></p>
                  <p>Currency: <strong>{data.restaurant.currency}</strong></p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Subscription Snapshot</CardTitle>
                  <CardDescription>Managed by Platform Administrators</CardDescription>
                </CardHeader>
                <CardContent className="space-y-1 text-xs">
                  <p>Plan: <strong>{data.subscription?.plan_name_snapshot ?? data.subscription?.plan_code ?? '—'}</strong></p>
                  <p>Status: <strong>{data.subscription?.status ?? '—'}</strong></p>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : null}

        {section === 'profile' ? (
          <SettingsSection title="Business Profile" description="Public and legal business details. Slug and lifecycle status are immutable.">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Display Name</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.name} onChange={(e) => { setProfileForm({ ...profileForm, name: e.target.value }); setDirty(true); }} />
              </div>
              <div>
                <label className="text-xs font-semibold">Legal Business Name</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.legalName} onChange={(e) => { setProfileForm({ ...profileForm, legalName: e.target.value }); setDirty(true); }} />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Tagline</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.tagline} onChange={(e) => { setProfileForm({ ...profileForm, tagline: e.target.value }); setDirty(true); }} />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Description</label>
                <textarea disabled={!canEdit} rows={2} className="mt-1 w-full rounded-md border bg-background p-2.5 text-sm" value={profileForm.description} onChange={(e) => { setProfileForm({ ...profileForm, description: e.target.value }); setDirty(true); }} />
              </div>
              <div>
                <label className="text-xs font-semibold">Contact Name</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.contactName} onChange={(e) => { setProfileForm({ ...profileForm, contactName: e.target.value }); setDirty(true); }} />
              </div>
              <div>
                <label className="text-xs font-semibold">Contact Email</label>
                <input disabled={!canEdit} type="email" className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.contactEmail} onChange={(e) => { setProfileForm({ ...profileForm, contactEmail: e.target.value }); setDirty(true); }} />
              </div>
              <div>
                <label className="text-xs font-semibold">Contact Phone</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.contactPhone} onChange={(e) => { setProfileForm({ ...profileForm, contactPhone: e.target.value }); setDirty(true); }} />
              </div>
              <div>
                <label className="text-xs font-semibold">FSSAI Number (14 digits, optional)</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.fssaiNumber} onChange={(e) => { setProfileForm({ ...profileForm, fssaiNumber: e.target.value }); setDirty(true); }} />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Address</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.addressLine} onChange={(e) => { setProfileForm({ ...profileForm, addressLine: e.target.value }); setDirty(true); }} />
              </div>
              <div>
                <label className="text-xs font-semibold">City</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.city} onChange={(e) => { setProfileForm({ ...profileForm, city: e.target.value }); setDirty(true); }} />
              </div>
              <div>
                <label className="text-xs font-semibold">State</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.state} onChange={(e) => { setProfileForm({ ...profileForm, state: e.target.value }); setDirty(true); }} />
              </div>
              <div>
                <label className="text-xs font-semibold">Website URL</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.websiteUrl} onChange={(e) => { setProfileForm({ ...profileForm, websiteUrl: e.target.value }); setDirty(true); }} />
              </div>
              <div>
                <label className="text-xs font-semibold">Instagram Handle</label>
                <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={profileForm.instagramHandle} onChange={(e) => { setProfileForm({ ...profileForm, instagramHandle: e.target.value }); setDirty(true); }} />
              </div>
            </div>
          </SettingsSection>
        ) : null}

        {section === 'branding' ? (
          <div className="grid gap-6 xl:grid-cols-12">
            <div className="space-y-6 xl:col-span-7">
              <SettingsSection
                title="Branding Studio"
                description="Private assets stored in tenant-scoped restaurant-assets bucket (JPEG, PNG, WebP only)."
                action={
                  canEdit ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setBrandingForm((prev) => ({
                          ...prev,
                          primaryColor: '#16A34A',
                          accentColor: '#4ADE80',
                          menuTheme: 'emerald',
                        }));
                        setDirty(true);
                      }}
                    >
                      Reset Defaults
                    </Button>
                  ) : null
                }
              >
                <div className="space-y-5">
                  <ImageUpload
                    label="Restaurant Logo (Max 2 MB)"
                    hint="Square JPEG, PNG, or WebP. Stored privately with signed URLs."
                    previewUrl={brandingForm.logoUrl}
                    maxSizeBytes={2 * 1024 * 1024}
                    disabled={!canEdit}
                    uploading={uploadingAsset === 'logo'}
                    onSelectFile={(f) => void handleUploadAsset('logo', f)}
                    onRemove={() => {
                      setBrandingForm((p) => ({ ...p, logoPath: null, logoUrl: null }));
                      setDirty(true);
                    }}
                  />
                  <ImageUpload
                    label="Cover Banner (Max 5 MB)"
                    hint="Wide JPEG, PNG, or WebP for customer digital menu header."
                    previewUrl={brandingForm.coverUrl}
                    maxSizeBytes={5 * 1024 * 1024}
                    disabled={!canEdit}
                    uploading={uploadingAsset === 'cover'}
                    onSelectFile={(f) => void handleUploadAsset('cover', f)}
                    onRemove={() => {
                      setBrandingForm((p) => ({ ...p, coverPath: null, coverUrl: null }));
                      setDirty(true);
                    }}
                  />
                  <ColorPicker
                    label="Brand Primary Color"
                    value={brandingForm.primaryColor}
                    onChange={(primaryColor) => {
                      setBrandingForm((p) => ({ ...p, primaryColor }));
                      setDirty(true);
                    }}
                  />
                  <ColorPicker
                    label="Accent Color"
                    value={brandingForm.accentColor}
                    onChange={(accentColor) => {
                      setBrandingForm((p) => ({ ...p, accentColor }));
                      setDirty(true);
                    }}
                  />
                </div>
              </SettingsSection>
            </div>
            <div className="xl:col-span-5">
              <BrandingPreview
                restaurantName={data.restaurant.name}
                tagline={brandingForm.tagline}
                primaryColor={brandingForm.primaryColor}
                accentColor={brandingForm.accentColor}
                logoUrl={brandingForm.logoUrl}
                coverUrl={brandingForm.coverUrl}
              />
            </div>
          </div>
        ) : null}

        {section === 'operating-hours' ? (
          <div className="space-y-6">
            <SettingsSection
              title="Weekly Operating Hours"
              description={`Evaluated in ${data.restaurant.timezone}. Supports multiple intervals and overnight hours.`}
            >
              <WeeklyHoursEditor
                schedule={hoursState}
                disabled={!canEdit}
                onChange={(next) => {
                  setHoursState(next);
                  setDirty(true);
                }}
              />
            </SettingsSection>

            <SettingsSection title="Special Holiday Hours & Temporary Closures" description="Override regular weekly schedule for specific dates.">
              <form onSubmit={handleAddSpecialHours} className="mb-4 grid gap-3 sm:grid-cols-4">
                <input type="date" required disabled={!canEdit} value={specialForm.specialDate} onChange={(e) => setSpecialForm({ ...specialForm, specialDate: e.target.value })} className="h-9 rounded-md border bg-background px-2.5 text-xs" />
                <input type="text" required disabled={!canEdit} placeholder="Holiday label (e.g. Diwali)" value={specialForm.label} onChange={(e) => setSpecialForm({ ...specialForm, label: e.target.value })} className="h-9 rounded-md border bg-background px-2.5 text-xs" />
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" disabled={!canEdit} checked={specialForm.isClosed} onChange={(e) => setSpecialForm({ ...specialForm, isClosed: e.target.checked })} />
                  <span>Closed all day</span>
                </label>
                <Button type="submit" size="sm" disabled={!canEdit || m.saveSpecialHours.isPending}>
                  Add Override
                </Button>
              </form>
              <div className="space-y-2 text-xs">
                {data.specialHours.map((sh) => (
                  <div key={sh.id} className="flex items-center justify-between rounded-lg border p-2.5">
                    <div>
                      <span className="font-semibold">{sh.specialDate}</span> — {sh.label}{' '}
                      <StatusBadge label={sh.isClosed ? 'Closed' : 'Special Hours'} tone={sh.isClosed ? 'error' : 'info'} dot={false} />
                    </div>
                    {canEdit ? (
                      <button type="button" onClick={() => void m.removeSpecialHours.mutateAsync(sh.id)} className="rounded p-1 text-destructive hover:bg-muted">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </SettingsSection>
          </div>
        ) : null}

        {section === 'regional' ? (
          <SettingsSection title="Regional Configuration" description="Currency, timezone, language, and date/time formatting.">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Currency</label>
                <select disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={regionalForm.currency} onChange={(e) => { setRegionalForm({ ...regionalForm, currency: e.target.value }); setDirty(true); }}>
                  <option value="INR">INR (Indian Rupee)</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold">Timezone</label>
                <select disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={regionalForm.timezone} onChange={(e) => { setRegionalForm({ ...regionalForm, timezone: e.target.value }); setDirty(true); }}>
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold">Default Language</label>
                <select disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={regionalForm.defaultLanguage} onChange={(e) => { setRegionalForm({ ...regionalForm, defaultLanguage: e.target.value as 'en' | 'gu' | 'hi' }); setDirty(true); }}>
                  <option value="en">English</option>
                  <option value="gu">ગુજરાતી (Gujarati)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold">Date / Time Format</label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <select disabled={!canEdit} className="h-9 rounded-md border bg-background px-2 text-xs" value={regionalForm.dateFormat} onChange={(e) => { setRegionalForm({ ...regionalForm, dateFormat: e.target.value as 'DD/MM/YYYY' }); setDirty(true); }}>
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                  <select disabled={!canEdit} className="h-9 rounded-md border bg-background px-2 text-xs" value={regionalForm.timeFormat} onChange={(e) => { setRegionalForm({ ...regionalForm, timeFormat: e.target.value as '12h' | '24h' }); setDirty(true); }}>
                    <option value="12h">12-hour</option>
                    <option value="24h">24-hour</option>
                  </select>
                </div>
              </div>
            </div>
          </SettingsSection>
        ) : null}

        {section === 'tax' ? (
          <SettingsSection title="GST & Tax Configuration" description="Stored in basis points. Actual invoice calculations arrive in Day 16+ billing module.">
            <TaxSettingsForm
              values={taxForm}
              disabled={!canEdit}
              onChange={(next) => {
                setTaxForm(next);
                setDirty(true);
              }}
            />
          </SettingsSection>
        ) : null}

        {section === 'invoice' ? (
          <div className="grid gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <SettingsSection title="Invoice & Receipt Preferences" description="Formatting preferences only; does not consume invoice sequence numbers.">
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold">Invoice Prefix</label>
                      <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={invoiceForm.invoicePrefix} onChange={(e) => { setInvoiceForm({ ...invoiceForm, invoicePrefix: e.target.value.toUpperCase() }); setDirty(true); }} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">Thermal Paper Size</label>
                      <select disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={invoiceForm.paperSize} onChange={(e) => { setInvoiceForm({ ...invoiceForm, paperSize: e.target.value as '58mm' | '80mm' }); setDirty(true); }}>
                        <option value="58mm">58 mm</option>
                        <option value="80mm">80 mm</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Receipt Header</label>
                    <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={invoiceForm.receiptHeader} onChange={(e) => { setInvoiceForm({ ...invoiceForm, receiptHeader: e.target.value }); setDirty(true); }} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Thank-You Message</label>
                    <input disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={invoiceForm.thankYouMessage} onChange={(e) => { setInvoiceForm({ ...invoiceForm, thankYouMessage: e.target.value }); setDirty(true); }} />
                  </div>
                  <PreferenceToggle label="Show Logo on Receipt" checked={invoiceForm.showLogoOnReceipt} disabled={!canEdit} onChange={(v) => { setInvoiceForm({ ...invoiceForm, showLogoOnReceipt: v }); setDirty(true); }} />
                  <PreferenceToggle label="Show Contact Details" checked={invoiceForm.showContactOnReceipt} disabled={!canEdit} onChange={(v) => { setInvoiceForm({ ...invoiceForm, showContactOnReceipt: v }); setDirty(true); }} />
                  <PreferenceToggle label="Show Tax Breakdown" checked={invoiceForm.showTaxOnReceipt} disabled={!canEdit} onChange={(v) => { setInvoiceForm({ ...invoiceForm, showTaxOnReceipt: v }); setDirty(true); }} />
                </div>
              </SettingsSection>
            </div>
            <div className="xl:col-span-5">
              <InvoicePreview
                restaurantName={data.restaurant.name}
                invoicePrefix={invoiceForm.invoicePrefix}
                receiptHeader={invoiceForm.receiptHeader}
                receiptFooter={invoiceForm.receiptFooter}
                thankYouMessage={invoiceForm.thankYouMessage}
                showLogo={invoiceForm.showLogoOnReceipt}
                showContact={invoiceForm.showContactOnReceipt}
                showTax={invoiceForm.showTaxOnReceipt}
                paperSize={invoiceForm.paperSize}
                gstin={data.restaurant.gstin ?? undefined}
                contactPhone={data.restaurant.contact_phone ?? undefined}
              />
            </div>
          </div>
        ) : null}

        {section === 'orders' ? (
          <SettingsSection
            title="Order & Dining Session Preferences"
            description="Control QR ordering authorization, waiter approval, cancellation windows, quantity limits, prep estimates, and audio chimes."
            action={
              <Button size="sm" variant="secondary" onClick={() => navigate('/orders')}>
                Open Live Orders
              </Button>
            }
          >
            <div className="space-y-5">
              <div className="space-y-3">
                <PreferenceToggle
                  label="Dine-In Ordering Service"
                  description="Required for both QR and waiter table ordering."
                  checked={orderForm.dineInEnabled}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm({ ...orderForm, dineInEnabled: v });
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Enable Customer QR Ordering"
                  description="Allows guests to submit self-orders when a valid dining session authorization policy is selected."
                  checked={orderForm.qrOrderingEnabled}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm((p) => ({
                      ...p,
                      qrOrderingEnabled: v,
                      diningAuthPolicy:
                        v && p.diningAuthPolicy === 'DISABLED'
                          ? 'STAFF_ACTIVATED_SESSION'
                          : p.diningAuthPolicy,
                    }));
                    setDirty(true);
                  }}
                />
              </div>

              <div className="grid gap-4 rounded-xl border bg-muted/20 p-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold">Dining Session Authorization Policy</label>
                  <select
                    disabled={!canEdit}
                    value={orderForm.diningAuthPolicy}
                    onChange={(e) => {
                      const policy = e.target.value as typeof orderForm.diningAuthPolicy;
                      setOrderForm((p) => ({
                        ...p,
                        diningAuthPolicy: policy,
                        qrOrderingEnabled: policy === 'DISABLED' ? false : p.qrOrderingEnabled,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="DISABLED">Disabled (QR Browse Only)</option>
                    <option value="STAFF_ACTIVATED_SESSION">
                      Staff Activated Session (Recommended)
                    </option>
                    <option value="SHORT_LIVED_QR_TOKEN">
                      Short-Lived Expiring QR Token Credential
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Prevents off-premise ordering from permanent QR URLs. Staff Activated requires an open table session first.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold">Session Credential Expiry (Minutes)</label>
                  <input
                    type="number"
                    min={15}
                    max={480}
                    disabled={!canEdit}
                    value={orderForm.sessionCredentialTtlMinutes}
                    onChange={(e) => {
                      setOrderForm({ ...orderForm, sessionCredentialTtlMinutes: Number(e.target.value) });
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <PreferenceToggle
                  label="Require Staff Acceptance Before Kitchen Preparation"
                  description="Customer QR orders start in Pending until Waiter/Manager accepts or rejects."
                  checked={orderForm.requireWaiterApproval}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm({ ...orderForm, requireWaiterApproval: v });
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Require 4-Digit Table PIN on Session Join"
                  description="When enabled, waiters share a session PIN so only seated guests can join the table."
                  checked={orderForm.requireTablePinForSession}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm({ ...orderForm, requireTablePinForSession: v });
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Allow Additional Orders in Active Session"
                  description="Guests can submit multiple rounds (Starters -> Mains -> Desserts) under one session."
                  checked={orderForm.allowAdditionalOrders}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm({ ...orderForm, allowAdditionalOrders: v });
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Allow Customer Self-Cancel After Acceptance"
                  description="Default off: guests may only cancel Pending orders inside the grace window."
                  checked={orderForm.customerCanCancelAccepted}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm({ ...orderForm, customerCanCancelAccepted: v });
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Allow Special Cooking Instructions"
                  checked={orderForm.allowSpecialInstructions}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm({ ...orderForm, allowSpecialInstructions: v });
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Allow Call Waiter Requests"
                  checked={orderForm.allowCallWaiter}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm({ ...orderForm, allowCallWaiter: v });
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Allow Request Bill Alerts"
                  description="Sends a live service alert to staff; invoices generate in Day 14."
                  checked={orderForm.allowBillRequest}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm({ ...orderForm, allowBillRequest: v });
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Display Restaurant Dish Preparation Estimates"
                  checked={orderForm.showPrepTimeEstimates}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm({ ...orderForm, showPrepTimeEstimates: v });
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Play Audio Chime on Incoming Orders"
                  checked={orderForm.soundAlertNewOrder}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setOrderForm({ ...orderForm, soundAlertNewOrder: v });
                    setDirty(true);
                  }}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <label className="text-xs font-semibold">Default Prep Time (Min)</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    disabled={!canEdit}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                    value={orderForm.defaultPrepMinutes}
                    onChange={(e) => {
                      setOrderForm({ ...orderForm, defaultPrepMinutes: Number(e.target.value) });
                      setDirty(true);
                    }}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Cancel Window (Min)</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    disabled={!canEdit}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                    value={orderForm.customerCancelWindowMinutes}
                    onChange={(e) => {
                      setOrderForm({ ...orderForm, customerCancelWindowMinutes: Number(e.target.value) });
                      setDirty(true);
                    }}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Max Qty / Dish</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    disabled={!canEdit}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                    value={orderForm.maxQuantityPerItem}
                    onChange={(e) => {
                      setOrderForm({ ...orderForm, maxQuantityPerItem: Number(e.target.value) });
                      setDirty(true);
                    }}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Max Lines / Order</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    disabled={!canEdit}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                    value={orderForm.maxItemsPerOrder}
                    onChange={(e) => {
                      setOrderForm({ ...orderForm, maxItemsPerOrder: Number(e.target.value) });
                      setDirty(true);
                    }}
                  />
                </div>
              </div>
            </div>
          </SettingsSection>
        ) : null}

        {section === 'kitchen' ? (
          <SettingsSection
            title="Kitchen Display & Routing Preferences"
            description="Configure default KOT routing rules, delay warning thresholds, thermal slip paper width, sound alerts, and optional waiting-area Food Ready Display."
            action={
              <Button size="sm" variant="outline" onClick={() => navigate('/kitchen')}>
                Open Kitchen Command Center
              </Button>
            }
          >
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold">Default Fallback Station</label>
                  <select
                    disabled={!canManageKitchen}
                    value={kitchenForm.defaultStationId ?? ''}
                    onChange={(e) => {
                      setKitchenForm((p) => ({
                        ...p,
                        defaultStationId: e.target.value || null,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="">First Default / Unassigned Fallback Queue</option>
                    {((data as { kitchenStations?: Array<{ id: string; name: string; code: string; isActive: boolean }> }).kitchenStations ?? [])
                      .filter((st) => st.isActive)
                      .map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name} ({st.code})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Station Routing Rule</label>
                  <select
                    disabled={!canManageKitchen}
                    value={kitchenForm.routingMode}
                    onChange={(e) => {
                      setKitchenForm((p) => ({
                        ...p,
                        routingMode: e.target.value as KitchenRoutingMode,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    {KITCHEN_ROUTING_MODES.map((rm) => (
                      <option key={rm} value={rm}>
                        {rm.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Ticket Display Density</label>
                  <select
                    disabled={!canManageKitchen}
                    value={kitchenForm.ticketDisplayDensity}
                    onChange={(e) => {
                      setKitchenForm((p) => ({
                        ...p,
                        ticketDisplayDensity: e.target.value as KitchenDisplayDensity,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    {KITCHEN_DISPLAY_DENSITIES.map((d) => (
                      <option key={d} value={d}>
                        {d.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Default Prep Duration (Min)</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    disabled={!canManageKitchen}
                    value={kitchenForm.defaultPrepMinutes}
                    onChange={(e) => {
                      setKitchenForm((p) => ({ ...p, defaultPrepMinutes: Number(e.target.value) }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold">Delay Warning Threshold (Min)</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    disabled={!canManageKitchen}
                    value={kitchenForm.delayWarningMinutes}
                    onChange={(e) => {
                      setKitchenForm((p) => ({
                        ...p,
                        delayWarningMinutes: Number(e.target.value),
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold">Urgent Delay Threshold (Min)</label>
                  <input
                    type="number"
                    min={2}
                    max={240}
                    disabled={!canManageKitchen}
                    value={kitchenForm.urgentDelayMinutes}
                    onChange={(e) => {
                      setKitchenForm((p) => ({ ...p, urgentDelayMinutes: Number(e.target.value) }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold">Default KOT Paper Size</label>
                  <select
                    disabled={!canManageKitchen}
                    value={kitchenForm.defaultPaperSize}
                    onChange={(e) => {
                      setKitchenForm((p) => ({
                        ...p,
                        defaultPaperSize: e.target.value as KitchenPaperSize,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    {KITCHEN_PAPER_SIZES.map((ps) => (
                      <option key={ps} value={ps}>
                        {ps}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Kitchen Theme Preference</label>
                  <select
                    disabled={!canManageKitchen}
                    value={kitchenForm.kitchenThemePreference}
                    onChange={(e) => {
                      setKitchenForm((p) => ({
                        ...p,
                        kitchenThemePreference: e.target.value as typeof p.kitchenThemePreference,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="orbit-dark">Orbit Dark (Recommended KDS)</option>
                    <option value="midnight-ocean">Midnight Ocean</option>
                    <option value="royal-graphite">Royal Graphite</option>
                    <option value="ivory-luxe">Ivory Luxe (Bright Kitchen)</option>
                    <option value="system">System Preference</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <PreferenceToggle
                  label="Kitchen Audio Alerts"
                  description="Play chime when new KOTs arrive or preparing dishes are cancelled."
                  checked={kitchenForm.soundAlertsEnabled}
                  disabled={!canManageKitchen}
                  onChange={(v) => {
                    setKitchenForm((p) => ({ ...p, soundAlertsEnabled: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Auto-Print / Prompt KOT on Order Accept"
                  description="Prompts browser thermal slip print preview upon ticket generation (silent print in Day 17 Desktop)."
                  checked={kitchenForm.autoPrintOnAccept}
                  disabled={!canManageKitchen}
                  onChange={(v) => {
                    setKitchenForm((p) => ({ ...p, autoPrintOnAccept: v }));
                    setDirty(true);
                  }}
                />
              </div>

              <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
                <PreferenceToggle
                  label="Enable Public Food-Ready Waiting Screen"
                  description="Publishes strictly order numbers and PREPARING / READY status for pickup screens—zero customer PII or internal items."
                  checked={kitchenForm.foodReadyDisplayEnabled}
                  disabled={!canManageKitchen}
                  onChange={(v) => {
                    setKitchenForm((p) => ({ ...p, foodReadyDisplayEnabled: v }));
                    setDirty(true);
                  }}
                />

                {(data as { kitchenSettings?: { foodReadyToken?: string | null } }).kitchenSettings
                  ?.foodReadyToken ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground">Restricted Food-Ready Screen Link</p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        {`${(import.meta.env.VITE_CUSTOMER_APP_URL as string | undefined)?.replace(/\/+$/, '') || window.location.origin}/food-ready/${(data as { kitchenSettings?: { foodReadyToken?: string | null } }).kitchenSettings?.foodReadyToken}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const base =
                            (import.meta.env.VITE_CUSTOMER_APP_URL as string | undefined)?.replace(
                              /\/+$/,
                              ''
                            ) || window.location.origin;
                          const tok = (data as { kitchenSettings?: { foodReadyToken?: string | null } })
                            .kitchenSettings?.foodReadyToken;
                          if (tok) {
                            void navigator.clipboard?.writeText(`${base}/food-ready/${tok}`);
                            setToast({
                              title: 'Display URL copied',
                              desc: 'Open this link on waiting-area displays.',
                              tone: 'success',
                            });
                          }
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy URL</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => navigate('/kitchen/food-ready')}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Preview Board</span>
                      </Button>
                      {canManageKitchen && m.saveKitchenSettings ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            void m.saveKitchenSettings
                              ?.mutateAsync({
                                ...kitchenForm,
                                regenerateFoodReadyToken: true,
                              })
                              .then(() =>
                                setToast({
                                  title: 'Food-Ready link rotated',
                                  desc: 'Previous display link was revoked cleanly.',
                                  tone: 'success',
                                })
                              )
                          }
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Rotate Token</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Enable above and click Save Changes to generate an opaque waiting-area display URL.
                  </p>
                )}
              </div>
            </div>
          </SettingsSection>
        ) : null}

        {section === 'staff' ? (
          <SettingsSection
            title="Staff, Shift & Waiter Operations"
            description="Configure table assignment policies, waiter self-service controls, request auto-routing, and break thresholds."
            action={
              <Button size="sm" variant="secondary" onClick={() => navigate('/staff')}>
                Open Staff Command Center
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="space-y-3">
                <PreferenceToggle
                  label="Auto-Route Guest Requests to Primary Assigned Waiter"
                  description="When a customer submits Call Waiter, Water, or Bill request, route automatically to the table's active primary captain."
                  checked={staffForm.autoRouteRequestsToAssignedWaiter}
                  disabled={!canManageStaffSettings}
                  onChange={(v) => {
                    setStaffForm((p) => ({ ...p, autoRouteRequestsToAssignedWaiter: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Fallback Unassigned Requests to Manager Queue"
                  description="Unassigned tables remain clearly visible in Manager Live Operations instead of dropping silently."
                  checked={staffForm.fallbackUnassignedToManagers}
                  disabled={!canManageStaffSettings}
                  onChange={(v) => {
                    setStaffForm((p) => ({ ...p, fallbackUnassignedToManagers: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Allow Waiters to Toggle Own Availability"
                  description="Lets signed-in staff toggle Available, Busy, On Break, or Off Duty within policy."
                  checked={staffForm.allowWaiterSelfAvailability}
                  disabled={!canManageStaffSettings}
                  onChange={(v) => {
                    setStaffForm((p) => ({ ...p, allowWaiterSelfAvailability: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Allow Staff Self Check-In / Out"
                  description="Enables punch-in/break/punch-out from Waiter PWA and Staff Dashboard using trusted server time."
                  checked={staffForm.allowStaffSelfCheckIn}
                  disabled={!canManageStaffSettings}
                  onChange={(v) => {
                    setStaffForm((p) => ({ ...p, allowStaffSelfCheckIn: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Allow Multiple Primary Waiters Per Table"
                  description="Off by default so each table has one clear primary owner; when off, new primary assignments replace prior ones."
                  checked={staffForm.allowMultiPrimaryTableAssignment}
                  disabled={!canManageStaffSettings}
                  onChange={(v) => {
                    setStaffForm((p) => ({ ...p, allowMultiPrimaryTableAssignment: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Waiter Sound Chimes for Requests & Food Ready"
                  checked={staffForm.soundAlertsWaiterEnabled}
                  disabled={!canManageStaffSettings}
                  onChange={(v) => {
                    setStaffForm((p) => ({ ...p, soundAlertsWaiterEnabled: v }));
                    setDirty(true);
                  }}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold">Default Shift Duration (hrs)</label>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    step="0.5"
                    disabled={!canManageStaffSettings}
                    value={staffForm.defaultShiftHours}
                    onChange={(e) => {
                      setStaffForm((p) => ({
                        ...p,
                        defaultShiftHours: Number(e.target.value) || 8,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Break Grace Limit (mins)</label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    disabled={!canManageStaffSettings}
                    value={staffForm.breakGraceMinutes}
                    onChange={(e) => {
                      setStaffForm((p) => ({
                        ...p,
                        breakGraceMinutes: Number(e.target.value) || 0,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Waiter PWA Theme Default</label>
                  <select
                    disabled={!canManageStaffSettings}
                    value={staffForm.waiterThemePreference}
                    onChange={(e) => {
                      setStaffForm((p) => ({
                        ...p,
                        waiterThemePreference: e.target.value as typeof p.waiterThemePreference,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="system">Follow Device / Choice</option>
                    <option value="orbit-dark">Orbit Dark</option>
                    <option value="ivory-luxe">Ivory Luxe</option>
                    <option value="midnight-ocean">Midnight Ocean</option>
                    <option value="royal-graphite">Royal Graphite</option>
                  </select>
                </div>
              </div>
            </div>
          </SettingsSection>
        ) : null}

        {section === 'inventory' ? (
          <SettingsSection
            title="Inventory, Recipes & Automatic Stock Consumption"
            description="Control valuation rules, storage defaults, kitchen ingredient deduction timing, and shortage safeguards."
            action={
              <Button size="sm" variant="secondary" onClick={() => navigate('/inventory')}>
                Open Inventory Studio
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold">Default Receiving Storage Zone</label>
                  <select
                    disabled={!canManageInventorySettings}
                    value={inventoryForm.defaultLocationId ?? ''}
                    onChange={(e) => {
                      setInventoryForm((p) => ({
                        ...p,
                        defaultLocationId: e.target.value || null,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="">Restaurant Default (Main Kitchen)</option>
                    {(
                      (data as { inventoryLocations?: InventoryLocationRecord[] } | undefined)
                        ?.inventoryLocations ?? []
                    ).map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Valuation Method</label>
                  <select
                    disabled={!canManageInventorySettings}
                    value={inventoryForm.defaultValuationMethod}
                    onChange={(e) => {
                      setInventoryForm((p) => ({
                        ...p,
                        defaultValuationMethod: e.target.value as InventoryValuationMethod,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    {INVENTORY_VALUATION_METHODS.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Automatic Consumption Trigger</label>
                  <select
                    disabled={!canManageInventorySettings}
                    value={inventoryForm.consumptionTrigger}
                    onChange={(e) => {
                      setInventoryForm((p) => ({
                        ...p,
                        consumptionTrigger: e.target.value as InventoryConsumptionTrigger,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    {INVENTORY_CONSUMPTION_TRIGGERS.map((trg) => (
                      <option key={trg} value={trg}>
                        {trg === 'ON_PREP_START'
                          ? 'On Kitchen Prep Start (Default)'
                          : 'On Order Acceptance'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Insufficient Stock Policy</label>
                  <select
                    disabled={!canManageInventorySettings}
                    value={inventoryForm.insufficientStockPolicy}
                    onChange={(e) => {
                      setInventoryForm((p) => ({
                        ...p,
                        insufficientStockPolicy: e.target.value as InventoryShortagePolicy,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    {INVENTORY_SHORTAGE_POLICIES.map((pol) => (
                      <option key={pol} value={pol}>
                        {pol}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Reorder Threshold Multiplier</label>
                  <input
                    type="number"
                    min={0.1}
                    max={5}
                    step="0.1"
                    disabled={!canManageInventorySettings}
                    value={inventoryForm.lowStockThresholdMultiplier}
                    onChange={(e) => {
                      setInventoryForm((p) => ({
                        ...p,
                        lowStockThresholdMultiplier: Number(e.target.value) || 1,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold">Expiry Warning Window (Days)</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    disabled={!canManageInventorySettings}
                    value={inventoryForm.expiryWarningDays}
                    onChange={(e) => {
                      setInventoryForm((p) => ({
                        ...p,
                        expiryWarningDays: Number(e.target.value) || 7,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <PreferenceToggle
                  label="Enable Automatic Recipe Deduction"
                  description="Deduct mapped dish, variant override, and add-on ingredients automatically."
                  checked={inventoryForm.autoConsumptionEnabled}
                  disabled={!canManageInventorySettings}
                  onChange={(v) => {
                    setInventoryForm((p) => ({ ...p, autoConsumptionEnabled: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Reserve Ingredients on Order Acceptance"
                  description="Locks stock quantities when an order is accepted before prep begins."
                  checked={inventoryForm.reserveStockOnOrderAccept}
                  disabled={!canManageInventorySettings}
                  onChange={(v) => {
                    setInventoryForm((p) => ({ ...p, reserveStockOnOrderAccept: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Enable Batch Tracking by Default on New Items"
                  checked={inventoryForm.batchTrackingDefault}
                  disabled={!canManageInventorySettings}
                  onChange={(v) => {
                    setInventoryForm((p) => ({ ...p, batchTrackingDefault: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Require Manager Approval Before Submitting Purchase Orders"
                  checked={inventoryForm.purchaseApprovalRequired}
                  disabled={!canManageInventorySettings}
                  onChange={(v) => {
                    setInventoryForm((p) => ({ ...p, purchaseApprovalRequired: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Low Stock & Out-of-Stock Alerts"
                  checked={inventoryForm.notifyLowStockEnabled}
                  disabled={!canManageInventorySettings}
                  onChange={(v) => {
                    setInventoryForm((p) => ({ ...p, notifyLowStockEnabled: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Batch Expiry & Expired Lock Alerts"
                  checked={inventoryForm.notifyExpiryEnabled}
                  disabled={!canManageInventorySettings}
                  onChange={(v) => {
                    setInventoryForm((p) => ({ ...p, notifyExpiryEnabled: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Unmapped Menu Recipe Alerts"
                  checked={inventoryForm.notifyUnmappedRecipeEnabled}
                  disabled={!canManageInventorySettings}
                  onChange={(v) => {
                    setInventoryForm((p) => ({ ...p, notifyUnmappedRecipeEnabled: v }));
                    setDirty(true);
                  }}
                />
              </div>
            </div>
          </SettingsSection>
        ) : null}

        {section === 'notifications' ? (
          <SettingsSection title="Notification Preferences" description="Preferences stored for upcoming real-time and push modules.">
            <div className="space-y-3">
              <PreferenceToggle label="New Order Alerts" checked={notifForm.notifyNewOrder} disabled={!canEdit} onChange={(v) => { setNotifForm({ ...notifForm, notifyNewOrder: v }); setDirty(true); }} />
              <PreferenceToggle label="Customer Waiter Requests" checked={notifForm.notifyWaiterRequest} disabled={!canEdit} onChange={(v) => { setNotifForm({ ...notifForm, notifyWaiterRequest: v }); setDirty(true); }} />
              <PreferenceToggle label="Food Ready Alerts" checked={notifForm.notifyFoodReady} disabled={!canEdit} onChange={(v) => { setNotifForm({ ...notifForm, notifyFoodReady: v }); setDirty(true); }} />
              <PreferenceToggle label="Bill Requests" checked={notifForm.notifyBillRequest} disabled={!canEdit} onChange={(v) => { setNotifForm({ ...notifForm, notifyBillRequest: v }); setDirty(true); }} />
              <PreferenceToggle label="Low Stock Alerts" checked={notifForm.notifyLowStock} disabled={!canEdit} onChange={(v) => { setNotifForm({ ...notifForm, notifyLowStock: v }); setDirty(true); }} />
              <PreferenceToggle label="Sound Chimes" checked={notifForm.soundEnabled} disabled={!canEdit} onChange={(v) => { setNotifForm({ ...notifForm, soundEnabled: v }); setDirty(true); }} />
            </div>
          </SettingsSection>
        ) : null}

        {section === 'customer-menu' ? (
          <SettingsSection
            title="Customer Digital Menu Experience"
            description="Control public QR menu visibility, welcome banner, multilingual support, display layout, and table assistance options."
            action={
              <Button size="sm" variant="secondary" onClick={() => navigate('/menu/preview')}>
                Open Live Menu Preview
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="space-y-3">
                <PreferenceToggle
                  label="Enable Public QR Digital Menu"
                  description="When disabled, scanning table QRs informs guests the digital menu is paused."
                  checked={customerMenuForm.isPublicMenuEnabled}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setCustomerMenuForm((p) => ({ ...p, isPublicMenuEnabled: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Show Welcome Screen Before Menu"
                  description="Displays branded restaurant hero, table badge, and language picker before browsing."
                  checked={customerMenuForm.showWelcomeScreen}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setCustomerMenuForm((p) => ({ ...p, showWelcomeScreen: v }));
                    setDirty(true);
                  }}
                />
              </div>

              <div>
                <label className="text-xs font-semibold">Custom Welcome Message</label>
                <textarea
                  disabled={!canEdit}
                  rows={2}
                  maxLength={240}
                  value={customerMenuForm.welcomeMessage}
                  onChange={(e) => {
                    setCustomerMenuForm((p) => ({ ...p, welcomeMessage: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="Welcome to our dining hall! Scan, customize, and explore fresh dishes."
                  className="mt-1 w-full rounded-md border bg-background p-2.5 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold">Default Customer Language</label>
                  <select
                    disabled={!canEdit}
                    value={customerMenuForm.defaultLanguage}
                    onChange={(e) => {
                      const nextLang = e.target.value as CustomerMenuLanguage;
                      setCustomerMenuForm((p) => ({
                        ...p,
                        defaultLanguage: nextLang,
                        supportedLanguages: p.supportedLanguages.includes(nextLang)
                          ? p.supportedLanguages
                          : [...p.supportedLanguages, nextLang],
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="en">English (en)</option>
                    <option value="hi">Hindi (hi)</option>
                    <option value="gu">Gujarati (gu)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Menu Card Display Style</label>
                  <select
                    disabled={!canEdit}
                    value={customerMenuForm.displayStyle}
                    onChange={(e) => {
                      setCustomerMenuForm((p) => ({
                        ...p,
                        displayStyle: e.target.value as CustomerMenuDisplayStyle,
                      }));
                      setDirty(true);
                    }}
                    className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    {CUSTOMER_MENU_DISPLAY_STYLES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold">Supported Customer Languages</span>
                <div className="flex flex-wrap gap-3">
                  {CUSTOMER_MENU_LANGUAGES.map((lang) => {
                    const checked = customerMenuForm.supportedLanguages.includes(lang);
                    return (
                      <label key={lang} className="inline-flex items-center gap-2 text-xs font-medium">
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={checked}
                          onChange={(e) => {
                            setCustomerMenuForm((p) => {
                              const next = e.target.checked
                                ? Array.from(new Set([...p.supportedLanguages, lang]))
                                : p.supportedLanguages.filter((x) => x !== lang);
                              return {
                                ...p,
                                supportedLanguages: next.length > 0 ? next : [p.defaultLanguage],
                              };
                            });
                            setDirty(true);
                          }}
                        />
                        {lang === 'en' ? 'English' : lang === 'hi' ? 'Hindi (हिन्दी)' : 'Gujarati (ગુજરાતી)'}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <PreferenceToggle
                  label="Show Featured Specials Section"
                  checked={customerMenuForm.showFeaturedSection}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setCustomerMenuForm((p) => ({ ...p, showFeaturedSection: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Show Bestsellers Section"
                  checked={customerMenuForm.showBestsellersSection}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setCustomerMenuForm((p) => ({ ...p, showBestsellersSection: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Show Chef Recommendations"
                  checked={customerMenuForm.showChefRecommendedSection}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setCustomerMenuForm((p) => ({ ...p, showChefRecommendedSection: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Show Public Contact Details"
                  checked={customerMenuForm.showPublicContact}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setCustomerMenuForm((p) => ({ ...p, showPublicContact: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Show Public Restaurant Address"
                  checked={customerMenuForm.showPublicAddress}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setCustomerMenuForm((p) => ({ ...p, showPublicAddress: v }));
                    setDirty(true);
                  }}
                />
                <PreferenceToggle
                  label="Allow Special Kitchen Instructions"
                  checked={customerMenuForm.allowSpecialInstructions}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setCustomerMenuForm((p) => ({ ...p, allowSpecialInstructions: v }));
                    setDirty(true);
                  }}
                />
              </div>

              <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <PreferenceToggle
                  label="Enable Promotional Banner"
                  description="Display a restaurant-configured announcement bar above the digital menu."
                  checked={customerMenuForm.promotionalBannerEnabled}
                  disabled={!canEdit}
                  onChange={(v) => {
                    setCustomerMenuForm((p) => ({ ...p, promotionalBannerEnabled: v }));
                    setDirty(true);
                  }}
                />
                {customerMenuForm.promotionalBannerEnabled ? (
                  <input
                    disabled={!canEdit}
                    maxLength={180}
                    value={customerMenuForm.promotionalBannerText}
                    onChange={(e) => {
                      setCustomerMenuForm((p) => ({ ...p, promotionalBannerText: e.target.value }));
                      setDirty(true);
                    }}
                    placeholder="e.g. Fresh Wood-Fired Pizzas served nightly 6 PM – 11 PM"
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  />
                ) : null}
              </div>

              <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <p className="text-xs font-semibold text-foreground">Customer Assistance Controls (Day 10 Ready)</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <PreferenceToggle
                    label="Show Call Waiter"
                    checked={customerMenuForm.allowCallWaiter}
                    disabled={!canEdit}
                    onChange={(v) => {
                      setCustomerMenuForm((p) => ({ ...p, allowCallWaiter: v }));
                      setDirty(true);
                    }}
                  />
                  <PreferenceToggle
                    label="Show Request Water"
                    checked={customerMenuForm.allowRequestWater}
                    disabled={!canEdit}
                    onChange={(v) => {
                      setCustomerMenuForm((p) => ({ ...p, allowRequestWater: v }));
                      setDirty(true);
                    }}
                  />
                  <PreferenceToggle
                    label="Show Request Assistance"
                    checked={customerMenuForm.allowRequestAssistance}
                    disabled={!canEdit}
                    onChange={(v) => {
                      setCustomerMenuForm((p) => ({ ...p, allowRequestAssistance: v }));
                      setDirty(true);
                    }}
                  />
                  <PreferenceToggle
                    label="Show Request Bill"
                    checked={customerMenuForm.allowBillRequest}
                    disabled={!canEdit}
                    onChange={(v) => {
                      setCustomerMenuForm((p) => ({ ...p, allowBillRequest: v }));
                      setDirty(true);
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold">Public House Policies (Optional)</label>
                <textarea
                  disabled={!canEdit}
                  rows={2}
                  maxLength={500}
                  value={customerMenuForm.publicPolicies}
                  onChange={(e) => {
                    setCustomerMenuForm((p) => ({ ...p, publicPolicies: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="e.g. Outside food prohibited. Allergies? Please inform staff before ordering."
                  className="mt-1 w-full rounded-md border bg-background p-2.5 text-sm"
                />
              </div>
            </div>
          </SettingsSection>
        ) : null}

        {section === 'payments' ? (
          <SettingsSection title="Payment Settings Foundation" description="Direct merchant UPI QR configuration belongs to Day 21; manual verification belongs to Day 22.">
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-lg border p-3.5">
                <span className="font-medium">Merchant UPI Configuration</span>
                <StatusBadge
                  label={data.paymentSettingsSummary ? 'Configured' : 'Not Configured (Day 21)'}
                  tone={data.paymentSettingsSummary ? 'success' : 'warning'}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                RestroPilot uses direct merchant UPI QRs without third-party payment gateways and never collects UPI PINs.
              </p>
            </div>
          </SettingsSection>
        ) : null}

        {section === 'subscription' ? (
          <SettingsSection title="Subscription Overview (Read-Only)" description="Managed by RestroPilot Platform Administrators.">
            {data.subscription ? (
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg border p-3.5">
                  <p className="text-xs text-muted-foreground">Current Plan</p>
                  <p className="font-heading text-lg font-bold">
                    {data.subscription.plan_name_snapshot ?? data.subscription.plan_code}
                  </p>
                </div>
                <div className="rounded-lg border p-3.5">
                  <p className="text-xs text-muted-foreground">Status</p>
                  <StatusBadge label={data.subscription.status} tone="emerald" />
                </div>
                <div className="rounded-lg border p-3.5">
                  <p className="text-xs text-muted-foreground">Limits</p>
                  <p className="font-semibold">
                    {data.subscription.max_tables_snapshot ?? 'Custom'} tables ·{' '}
                    {data.subscription.max_staff_snapshot ?? 'Custom'} staff
                  </p>
                </div>
                <div className="rounded-lg border p-3.5">
                  <p className="text-xs text-muted-foreground">Period End</p>
                  <p className="font-semibold">
                    {new Date(data.subscription.current_period_end).toLocaleDateString()}
                  </p>
                </div>
                {data.subscription.price_paise_snapshot !== null ? (
                  <div className="rounded-lg border p-3.5 sm:col-span-2">
                    <p className="text-xs text-muted-foreground">Agreed Plan Rate Snapshot</p>
                    <p className="font-semibold">
                      {formatCurrencyFromPaise(data.subscription.price_paise_snapshot, data.restaurant.currency)}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No active subscription record found.</p>
            )}
          </SettingsSection>
        ) : null}

        {section === 'appearance' ? (
          <SettingsSection
            title="Orbit OS Appearance & Theme Studio"
            description="Customize workstation lighting mode and palette presets across this browser device."
          >
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Display Mode
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      { id: 'light', title: 'Light Mode', desc: 'Ivory Luxe bright editorial canvas', Icon: Sun },
                      { id: 'dark', title: 'Dark Mode', desc: 'Orbit Dark low-glare POS display', Icon: Moon },
                      { id: 'system', title: 'System Auto', desc: 'Match Windows/macOS preference', Icon: Monitor },
                    ] as Array<{ id: Theme; title: string; desc: string; Icon: typeof Sun }>
                  ).map(({ id, title, desc, Icon }) => {
                    const active = theme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTheme(id)}
                        className={`rounded-xl border p-4 text-left transition-all ${
                          active
                            ? 'border-primary bg-primary/10 shadow-glow'
                            : 'bg-background/60 hover:border-primary/40 hover:bg-muted/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Icon className={`h-5 w-5 ${active ? 'text-primary' : 'text-muted-foreground'}`} />
                          {active ? <Check className="h-4 w-4 text-primary" /> : null}
                        </div>
                        <p className="mt-2 font-heading text-sm font-bold text-foreground">{title}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Orbit OS Color Presets
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {ORBIT_THEME_PRESETS.map((preset) => {
                    const selected = themePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setThemePreset(preset.id)}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-left transition-all ${
                          selected
                            ? 'border-primary bg-primary/10 shadow-glow'
                            : 'bg-background/60 hover:border-primary/40 hover:bg-muted/40'
                        }`}
                      >
                        <div>
                          <p className="flex items-center gap-1.5 font-heading text-sm font-bold text-foreground">
                            <span>{preset.name}</span>
                            {selected ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{preset.tagline}</p>
                        </div>
                        <div className="flex shrink-0 -space-x-1.5">
                          {preset.swatches.map((hex) => (
                            <span
                              key={hex}
                              className="h-5 w-5 rounded-full border border-white/60 shadow-sm"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </SettingsSection>
        ) : null}

        {section === 'security' ? (
          <SettingsSection
            title="Tenant Security & Verified RBAC (Read-Only)"
            description="Permissions and data isolation enforced by PostgreSQL RLS and SECURITY DEFINER RPCs."
          >
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border bg-background/60 p-4">
                  <p className="text-xs font-semibold text-muted-foreground">Tenant Isolation</p>
                  <p className="mt-1 font-heading text-sm font-bold text-foreground">
                    Strict PostgreSQL Row Level Security
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Scoped strictly to restaurant ID <span className="font-mono">{data.restaurant.id.slice(0, 8)}…</span>
                  </p>
                </div>
                <div className="rounded-xl border bg-background/60 p-4">
                  <p className="text-xs font-semibold text-muted-foreground">Public QR Ordering Policy</p>
                  <p className="mt-1 font-heading text-sm font-bold text-foreground">
                    {orderForm.qrOrderingEnabled ? orderForm.diningAuthPolicy : 'DISABLED (Safe Default)'}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Server-side integer paise validation &amp; scoped idempotency active.
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border bg-muted/20 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Your Active Permissions ({permissions.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {permissions.map((perm) => (
                    <span
                      key={perm}
                      className="rounded-md border bg-card px-2 py-0.5 font-mono text-[11px] font-medium text-foreground"
                    >
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </SettingsSection>
        ) : null}

        {(canEdit ||
          (section === 'kitchen' && canManageKitchen) ||
          (section === 'staff' && canManageStaffSettings) ||
          (section === 'inventory' && canManageInventorySettings)) &&
        section !== 'overview' &&
        section !== 'payments' &&
        section !== 'subscription' &&
        section !== 'appearance' &&
        section !== 'security' ? (
          <SaveChangesBar
            dirty={dirty}
            saving={
              m.saveBusinessProfile.isPending ||
              m.saveBranding.isPending ||
              m.saveOperatingHours.isPending ||
              m.saveRegional.isPending ||
              m.saveTax.isPending ||
              m.saveInvoice.isPending ||
              m.saveOrders.isPending ||
              m.saveNotifications.isPending ||
              m.saveCustomerMenu.isPending ||
              Boolean(m.saveKitchenSettings?.isPending) ||
              Boolean(m.saveStaffSettings?.isPending) ||
              Boolean(m.saveInventorySettings?.isPending)
            }
            onSave={() => void handleSaveSection()}
            onReset={() => {
              void refetch();
              setDirty(false);
            }}
          />
        ) : null}
      </SettingsLayout>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast title={toast.title} description={toast.desc} tone={toast.tone} onClose={() => setToast(null)} />
        </div>
      ) : null}
    </div>
  );
}
