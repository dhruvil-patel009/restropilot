import * as React from 'react';
import {
  Activity,
  Bell,
  Download,
  Keyboard,
  Monitor,
  Printer,
  RefreshCw,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import {
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  PageHeader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { getDesktopBridge } from '../../hooks/useDesktopBridge';

const SHORTCUTS = [
  { key: 'Ctrl + K', action: 'Open Command Palette' },
  { key: 'F2', action: 'New Manual Order' },
  { key: 'F3', action: 'Search Menu (in POS)' },
  { key: 'F4', action: 'Open Smart POS Workspace' },
  { key: 'F6', action: 'Live Orders Command Center' },
  { key: 'F7', action: 'Kitchen Display System (KDS)' },
  { key: 'F8', action: 'Billing & Invoices Workspace' },
  { key: 'Ctrl + P', action: 'Print Eligible Document' },
  { key: 'F11', action: 'Toggle Fullscreen' },
  { key: 'Esc', action: 'Close Active Dialog' },
];

export function DesktopSettingsStudioPage() {
  const bridge = getDesktopBridge();
  const [isOnline, setIsOnline] = React.useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [appInfo, setAppInfo] = React.useState<Awaited<ReturnType<NonNullable<typeof bridge>['getAppInfo']>> | null>(null);
  const [printers, setPrinters] = React.useState<Array<{ name: string; displayName: string; isDefault: boolean; status: number }>>([]);
  const [prefs, setPrefs] = React.useState({
    minimizeToTray: true,
    launchOnStartup: false,
    receiptPrinter: '',
    kitchenPrinter: '',
    reportPrinter: '',
    receiptPaperSize: '80mm' as '58mm' | '80mm' | 'A4',
    silentPrintEnabled: false,
    nativeNotificationsEnabled: true,
    soundEnabled: true,
  });
  const [logs, setLogs] = React.useState<string[]>([]);
  const [updateInfo, setUpdateInfo] = React.useState<{ configured: boolean; status: string; currentVersion: string } | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const refreshDesktopState = React.useCallback(async () => {
    if (!bridge) return;
    const [info, p, list, diag, upd] = await Promise.all([
      bridge.getAppInfo(),
      bridge.getPreferences(),
      bridge.listPrinters(),
      bridge.getDiagnostics(),
      bridge.checkForUpdates(),
    ]);
    setAppInfo(info);
    setPrefs(p);
    setPrinters(list);
    setLogs(diag);
    setUpdateInfo(upd);
  }, [bridge]);

  React.useEffect(() => {
    void refreshDesktopState();
  }, [refreshDesktopState]);

  const handleSavePrefs = async (patch: Partial<typeof prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    if (bridge) {
      await bridge.savePreferences(patch);
      setToast('Desktop preferences saved.');
    }
  };

  const handleTestPrint = async () => {
    if (!bridge) {
      window.print();
      return;
    }
    const res = await bridge.printDocument({
      title: 'RestroPilot Desktop Test Print',
      paperSize: prefs.receiptPaperSize,
      printerName: prefs.receiptPrinter || undefined,
      silent: prefs.silentPrintEnabled,
      html: `<div style="font-family:monospace;padding:12px;">
        <h2>RestroPilot Desktop</h2>
        <p>Printer Test (${prefs.receiptPaperSize})</p>
        <p>Timestamp: ${new Date().toLocaleString()}</p>
        <hr/><p>Orbit OS · Dhruvil Patel</p>
      </div>`,
    });
    setToast(res.ok ? 'Test print dispatched.' : `Print failed: ${res.error}`);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'RestroPilot' }, { label: 'Desktop Settings Studio' }]} />
      <PageHeader
        title="RestroPilot Desktop Studio"
        description="Native Windows printer management, multi-window displays, shortcuts, connectivity, and diagnostics."
        badge={
          <StatusBadge
            label={bridge ? `Electron v${appInfo?.electronVersion ?? ''}` : 'Web Browser Mode'}
            tone={bridge ? 'success' : 'info'}
          />
        }
        actions={
          <Button variant="outline" size="sm" onClick={() => void refreshDesktopState()} disabled={!bridge}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh Hardware
          </Button>
        }
      />

      {/* Connectivity & About */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold"><Wifi className="h-4 w-4 text-primary" /> Connectivity</span>
            <StatusBadge label={isOnline ? 'Online' : 'Offline'} tone={isOnline ? 'success' : 'error'} />
          </div>
          <p className="mt-2 text-muted-foreground">Safe online-first POS mode prevents duplicate offline order/payment collisions.</p>
        </Card>

        <Card className="p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-primary" /> About RestroPilot</span>
            <StatusBadge label={`v${appInfo?.version ?? '1.0.0'}`} tone="info" />
          </div>
          <p className="mt-2 font-medium text-foreground">RestroPilot Desktop — The Future of Restaurant Management</p>
          <p className="text-muted-foreground">Created by Dhruvil Patel · Windows x64</p>
        </Card>

        <Card className="p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold"><Download className="h-4 w-4 text-primary" /> Updates</span>
            <StatusBadge label={updateInfo?.configured ? 'Ready' : 'Manual / Unsigned'} tone="warning" />
          </div>
          <p className="mt-2 text-muted-foreground">
            {updateInfo?.status ?? 'Auto-updates disabled until code-signing certificate is configured.'}
          </p>
        </Card>
      </div>

      {/* Printer Management Studio */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Printer className="h-4 w-4 text-primary" /> Printer Management Studio
            </CardTitle>
            <CardDescription>
              {bridge ? `${printers.length} OS printer(s) detected` : 'Run inside RestroPilot Desktop EXE to enumerate installed Windows printers.'}
            </CardDescription>
          </div>
          <Button size="sm" onClick={() => void handleTestPrint()}>Test Print ({prefs.receiptPaperSize})</Button>
        </CardHeader>
        <CardContent className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="font-medium">Receipt Printer</label>
            <select value={prefs.receiptPrinter} onChange={(e) => void handleSavePrefs({ receiptPrinter: e.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
              <option value="">System Default</option>
              {printers.map((p) => <option key={p.name} value={p.name}>{p.displayName}</option>)}
            </select>
          </div>
          <div>
            <label className="font-medium">Kitchen (KOT) Printer</label>
            <select value={prefs.kitchenPrinter} onChange={(e) => void handleSavePrefs({ kitchenPrinter: e.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
              <option value="">System Default</option>
              {printers.map((p) => <option key={p.name} value={p.name}>{p.displayName}</option>)}
            </select>
          </div>
          <div>
            <label className="font-medium">Report Printer</label>
            <select value={prefs.reportPrinter} onChange={(e) => void handleSavePrefs({ reportPrinter: e.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
              <option value="">System Default</option>
              {printers.map((p) => <option key={p.name} value={p.name}>{p.displayName}</option>)}
            </select>
          </div>
          <div>
            <label className="font-medium">Thermal Paper Size</label>
            <select value={prefs.receiptPaperSize} onChange={(e) => void handleSavePrefs({ receiptPaperSize: e.target.value as '58mm' | '80mm' | 'A4' })} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
              <option value="58mm">58mm Thermal</option>
              <option value="80mm">80mm Thermal</option>
              <option value="A4">A4 Invoice</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Multi-window & Tray Preferences */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Monitor className="h-4 w-4 text-primary" /> Multi-Window & Tray Controls
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" disabled={!bridge} onClick={() => void bridge?.openSecondaryWindow('kds', '/kitchen')}>
                Launch Kitchen Window
              </Button>
              <Button variant="outline" size="sm" disabled={!bridge} onClick={() => void bridge?.openSecondaryWindow('bill-display', '/display/bill')}>
                Launch Customer Bill Display
              </Button>
              <Button variant="outline" size="sm" disabled={!bridge} onClick={() => void bridge?.sendNativeNotification({ title: 'RestroPilot Desktop', body: 'Native Windows notification verified!', route: '/desktop' })}>
                <Bell className="mr-1.5 h-3.5 w-3.5" /> Test Native Alert
              </Button>
            </div>
            <div className="space-y-2 pt-2">
              <label className="flex items-center gap-2"><input type="checkbox" checked={prefs.minimizeToTray} onChange={(e) => void handleSavePrefs({ minimizeToTray: e.target.checked })} /> Minimize to System Tray on close</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={prefs.launchOnStartup} onChange={(e) => void handleSavePrefs({ launchOnStartup: e.target.checked })} /> Launch RestroPilot on Windows startup (opt-in)</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={prefs.silentPrintEnabled} onChange={(e) => void handleSavePrefs({ silentPrintEnabled: e.target.checked })} /> Enable Silent Receipt Printing (after printer test)</label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Keyboard className="h-4 w-4 text-primary" /> Keyboard Shortcuts Reference
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable
              rows={SHORTCUTS}
              rowKey={(r) => r.key}
              columns={[
                { key: 'key', header: 'Shortcut', render: (r) => <kbd className="rounded border bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold">{r.key}</kbd> },
                { key: 'act', header: 'Action', render: (r) => r.action },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      {/* Sanitized Diagnostics */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-primary" /> Sanitized Diagnostics
            </CardTitle>
            <CardDescription>Tokens, JWTs, and passwords are automatically redacted.</CardDescription>
          </div>
          <Button variant="outline" size="sm" disabled={!bridge} onClick={() => void bridge?.exportDiagnostics().then((r) => r.savedPath && setToast(`Exported to ${r.savedPath}`))}>
            Export Log
          </Button>
        </CardHeader>
        <CardContent>
          <pre className="max-h-44 overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-[11px] text-muted-foreground">
            {logs.length > 0 ? logs.join('\n') : 'No diagnostic entries recorded yet.'}
          </pre>
        </CardContent>
      </Card>

      {toast ? <Toast title={toast} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
