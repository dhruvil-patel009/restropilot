export { AppShell, type AppShellProps } from './components/AppShell';
export { Badge, type BadgeProps } from './components/Badge';
export { BentoCard, BentoGrid, type BentoCardProps, type BentoGridProps } from './components/BentoCard';
export { BrandLogo, type BrandLogoProps } from './components/BrandLogo';
export { Breadcrumb, type BreadcrumbItem, type BreadcrumbProps } from './components/Breadcrumb';
export { Button, type ButtonProps } from './components/Button';
export {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './components/Card';
export { ChartCard, type ChartCardProps } from './components/ChartCard';
export { CommandPalette, type CommandItem, type CommandPaletteProps } from './components/CommandPalette';
export { ConfirmDialog, type ConfirmDialogProps } from './components/ConfirmDialog';
export { DataTable, type DataTableColumn, type DataTableProps } from './components/DataTable';
export {
  DateRangeFilter,
  type DateRangeFilterProps,
  type DateRangePreset,
} from './components/DateRangeFilter';
export { EmptyState, type EmptyStateProps } from './components/EmptyState';
export { ErrorState, type ErrorStateProps } from './components/ErrorState';
export { FoodMenuCard, type FoodMenuCardProps } from './components/FoodMenuCard';
export {
  SearchInput,
  SelectControl,
  type SearchInputProps,
  type SelectControlProps,
} from './components/FormControls';
export { Input, type InputProps } from './components/Input';
export { Loader, type LoaderProps } from './components/Loader';
export { MobileNavigation, type MobileNavigationProps } from './components/MobileNavigation';
export {
  NotificationDrawer,
  type NotificationDrawerProps,
  type NotificationItem,
} from './components/NotificationDrawer';
export {
  OrbitAreaChart,
  OrbitBarChart,
  OrbitDonutChart,
  type ChartDataPoint,
  type DonutSegment,
  type OrbitAreaChartProps,
  type OrbitBarChartProps,
} from './components/OrbitCharts';
export {
  OrderCard,
  OrderTicket,
  type OrderCardProps,
  type OrderTicketItem,
  type OrderTicketProps,
} from './components/OrderTicket';
export {
  BottomSheet,
  SideDrawer,
  type BottomSheetProps,
  type SideDrawerProps,
} from './components/OverlayPanels';
export { PageHeader, type PageHeaderProps } from './components/PageHeader';
export { ResponsiveModal, type ResponsiveModalProps } from './components/ResponsiveModal';
export {
  RestaurantSwitcher,
  type RestaurantOption,
  type RestaurantSwitcherProps,
} from './components/RestaurantSwitcher';
export {
  SegmentedControl,
  type SegmentedControlProps,
  type SegmentedOption,
} from './components/SegmentedControl';
export { Sidebar, type NavItem, type SidebarProps } from './components/Sidebar';
export { SkeletonLoader, type SkeletonLoaderProps } from './components/SkeletonLoader';
export { StatCard, type StatCardProps } from './components/StatCard';
export { StatusBadge, type StatusBadgeProps, type StatusTone } from './components/StatusBadge';
export {
  TableCard,
  TableFloorCard,
  type TableCardProps,
  type TableFloorCardProps,
} from './components/TableFloorCard';
export { OrbitTabs, type OrbitTabItem, type OrbitTabsProps } from './components/Tabs';
export {
  ORBIT_THEME_PRESETS,
  ThemeProvider,
  useTheme,
  type OrbitThemePreset,
  type Theme,
  type ThemeProviderProps,
} from './components/ThemeProvider';
export { ThemePresetSwitcher, ThemeToggle } from './components/ThemeToggle';
export { Toast, type ToastProps, type ToastTone } from './components/Toast';
export { UserMenu, type UserMenuProps } from './components/UserMenu';
export {
  SettingsLayout,
  SettingsNavigation,
  SettingsSection,
  type SettingsLayoutProps,
  type SettingsNavItem,
  type SettingsNavigationProps,
  type SettingsSectionProps,
} from './components/settings/SettingsLayout';
export {
  SetupProgressCard,
  SetupWizard,
  type SetupChecklistItem,
  type SetupProgressCardProps,
  type SetupWizardProps,
} from './components/settings/SetupProgressCard';
export {
  BrandingPreview,
  ColorPicker,
  ImageUpload,
  type BrandingPreviewProps,
  type ColorPickerProps,
  type ImageUploadProps,
} from './components/settings/BrandingStudioWidgets';
export {
  PreferenceToggle,
  SaveChangesBar,
  UnsavedChangesDialog,
  type PreferenceToggleProps,
  type SaveChangesBarProps,
  type UnsavedChangesDialogProps,
} from './components/settings/PreferenceControls';
export {
  TimeIntervalEditor,
  WeeklyHoursEditor,
  type TimeIntervalEditorProps,
  type WeeklyHoursEditorProps,
} from './components/settings/WeeklyHoursEditor';
export {
  InvoicePreview,
  TaxSettingsForm,
  type InvoicePreviewProps,
  type TaxSettingsFormProps,
  type TaxSettingsFormValues,
} from './components/settings/TaxAndInvoiceWidgets';
export {
  AVAILABILITY_META,
  DIETARY_TAG_META,
  DietaryBadgeGroup,
  DietaryMark,
  MenuAvailabilityBadge,
  MenuHighlightBadges,
  SPICE_META,
  SpiceLevelBadge,
} from './components/menu/MenuBadges';
export {
  MenuImageGalleryUploader,
  type MenuImageDraft,
  type MenuImageGalleryUploaderProps,
} from './components/menu/MenuImageGalleryUploader';
export {
  CustomerMenuPreviewSurface,
  type CustomerMenuPreviewSurfaceProps,
} from './components/menu/CustomerMenuPreviewSurface';
export {
  OPERATIONAL_TABLE_STATUSES,
  TABLE_STATUS_META,
  TableStatusBadge,
  type TableStatusBadgeProps,
} from './components/tables/TableStatusBadge';
export {
  TableShapeVisual,
  type TableShapeVisualProps,
} from './components/tables/TableShapeVisual';
export {
  QrCodeCardPreview,
  type QrCodeCardPreviewProps,
} from './components/tables/QrCodeCardPreview';
export {
  ORDER_SOURCE_LABELS,
  OrderStatusBadge,
  ServiceRequestBadge,
} from './components/orders/OrderStatusBadge';
export {
  KitchenLiveTimer,
  useKitchenClockNow,
  type KitchenLiveTimerProps,
} from './components/kitchen/KitchenLiveTimer';
export {
  KitchenTicketCard,
  type KitchenTicketCardProps,
} from './components/kitchen/KitchenTicketCard';
export {
  KotPrintModal,
  KotPrintPreview,
  type KotPrintModalProps,
  type KotPrintPreviewProps,
  type RestroPilotDesktopPrintBridge,
} from './components/kitchen/KotPrintPreview';
export {
  FoodReadyBoardView,
  type FoodReadyBoardViewProps,
} from './components/kitchen/FoodReadyBoardView';
export {
  KitchenLiveWorkspace,
  type KitchenLiveWorkspaceProps,
  type KitchenStaffOption,
} from './components/kitchen/KitchenLiveWorkspace';
export {
  EmploymentStatusBadge,
  StaffAvailabilityBadge,
  StaffDepartmentBadge,
} from './components/staff/StaffStatusBadges';
export {
  StaffProfileCard,
  type StaffProfileCardProps,
} from './components/staff/StaffProfileCard';
export {
  FoodDeliveryQueueCard,
  type FoodDeliveryQueueCardProps,
} from './components/staff/FoodDeliveryQueueCard';
export {
  ShiftCalendarGrid,
  type ShiftCalendarGridProps,
} from './components/staff/ShiftCalendarGrid';
export {
  BatchStatusBadge,
  InventoryAlertStatusBadge,
  InventoryCountStatusBadge,
  PurchaseOrderStatusBadge,
  StockHealthBadge,
  StockMovementTypeBadge,
} from './components/inventory/InventoryStatusBadges';
export {
  StockHealthBar,
  type StockHealthBarProps,
} from './components/inventory/StockHealthBar';
export {
  IngredientCard,
  type IngredientCardProps,
} from './components/inventory/IngredientCard';
export {
  RecipeCostSummaryCard,
  type RecipeCostSummaryCardProps,
} from './components/inventory/RecipeCostSummaryCard';
export {
  BatchExpiryCard,
  type BatchExpiryCardProps,
} from './components/inventory/BatchExpiryCard';
export {
  InvoiceStatusBadge,
  PaymentMethodBadge,
  PaymentRecordStatusBadge,
  RefundStatusBadge,
  RegisterSessionBadge,
  SettlementStatusBadge,
} from './components/billing/BillingStatusBadges';
export {
  UpiQrPaymentCard,
  type UpiQrPaymentCardProps,
} from './components/billing/UpiQrPaymentCard';
export {
  ReceiptDocumentView,
  type ReceiptDocumentViewProps,
} from './components/billing/ReceiptDocumentView';

export {
  TrendAreaChart,
  DonutBreakdownChart,
  PeakHourHeatmap,
  type TrendPoint,
  type TrendAreaChartProps,
  type DonutSlice,
  type DonutBreakdownChartProps,
  type HeatmapCell,
} from './components/analytics/BiCharts';
