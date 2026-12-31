import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Mail,
  MessageCircle,
  Phone,
  Rocket,
  Send,
} from 'lucide-react';
import { buildWhatsAppUrl } from '@restropilot/config';
import { DEMO_BOOKING_STATUSES, type DemoBookingStatus } from '@restropilot/types';
import { Button, Card, PageHeader } from '@restropilot/ui';
import {
  activateTrialFromLead,
  addDemoBookingNote,
  confirmOrRescheduleDemoBooking,
  fetchDemoBookingDetail,
  updateDemoBookingStatus,
  type DemoBookingDetailBundle,
} from '../../services/demoBookingsService';
import { BookingStatusBadge, RequestTypeBadge } from './SalesStatusBadge';

const IST_SLOTS = [
  { start: '10:00', end: '11:00', label: '10:00 AM – 11:00 AM' },
  { start: '11:00', end: '12:00', label: '11:00 AM – 12:00 PM' },
  { start: '12:00', end: '13:00', label: '12:00 PM – 01:00 PM' },
  { start: '14:00', end: '15:00', label: '02:00 PM – 03:00 PM' },
  { start: '15:00', end: '16:00', label: '03:00 PM – 04:00 PM' },
  { start: '16:00', end: '17:00', label: '04:00 PM – 05:00 PM' },
  { start: '17:00', end: '18:00', label: '05:00 PM – 06:00 PM' },
] as const;

export function DemoBookingDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [bundle, setBundle] = React.useState<DemoBookingDetailBundle | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionBusy, setActionBusy] = React.useState(false);
  const [actionMsg, setActionMsg] = React.useState<string | null>(null);

  const [noteText, setNoteText] = React.useState('');
  const [scheduleDate, setScheduleDate] = React.useState('');
  const [scheduleSlot, setScheduleSlot] = React.useState<string>(IST_SLOTS[0].label);
  const [meetingUrl, setMeetingUrl] = React.useState('');
  const [trialPlan, setTrialPlan] = React.useState<'STARTER' | 'PROFESSIONAL'>('PROFESSIONAL');

  const load = React.useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDemoBookingDetail(id);
      setBundle(data);
      setScheduleDate(data.booking.preferredDate ?? new Date().toISOString().slice(0, 10));
      setScheduleSlot(data.booking.preferredSlotLabel ?? IST_SLOTS[0].label);
      setMeetingUrl(data.booking.meetingUrl ?? '');
      if (data.booking.interestedPlan === 'Starter') {
        setTrialPlan('STARTER');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lead details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <div className="p-8 text-sm text-muted-foreground">Loading booking details...</div>;
  }
  if (error || !bundle) {
    return (
      <Card className="p-6">
        <p className="text-sm text-rose-600">{error ?? 'Lead not found'}</p>
        <Link to="/demo-bookings" className="mt-4 inline-block text-xs font-bold underline">
          Back to Demo Bookings
        </Link>
      </Card>
    );
  }

  const { booking, activities, notes, outbox } = bundle;

  const handleStatusChange = async (newStatus: DemoBookingStatus) => {
    if (newStatus === 'CONVERTED' && !booking.convertedRestaurantId) {
      setActionMsg(
        'Use "Activate 7-Day Trial" below to provision the restaurant before marking Converted.'
      );
      return;
    }
    setActionBusy(true);
    setActionMsg(null);
    try {
      await updateDemoBookingStatus({
        bookingId: booking.id,
        previousStatus: booking.status,
        newStatus,
      });
      await load();
      setActionMsg(`Status updated to ${newStatus}.`);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmOrReschedule = async (mode: 'CONFIRMED' | 'RESCHEDULED') => {
    const slotObj = IST_SLOTS.find((s) => s.label === scheduleSlot) ?? IST_SLOTS[0];
    setActionBusy(true);
    setActionMsg(null);
    try {
      await confirmOrRescheduleDemoBooking({
        bookingId: booking.id,
        date: scheduleDate,
        startTime: slotObj.start,
        endTime: slotObj.end,
        slotLabel: slotObj.label,
        meetingUrl: meetingUrl.trim() || null,
        newStatus: mode,
      });
      await load();
      setActionMsg(`Demo ${mode.toLowerCase()} for ${scheduleDate} (${slotObj.label} IST).`);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Slot update failed');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setActionBusy(true);
    try {
      await addDemoBookingNote(booking.id, noteText);
      setNoteText('');
      await load();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Failed to save note');
    } finally {
      setActionBusy(false);
    }
  };

  const handleActivateTrial = async () => {
    if (!booking.email) {
      setActionMsg('Customer email is required to send the Restaurant Admin invitation.');
      return;
    }
    setActionBusy(true);
    setActionMsg(null);
    try {
      const res = await activateTrialFromLead({
        bookingId: booking.id,
        planCode: trialPlan,
        trialDays: 7,
      });
      await load();
      setActionMsg(
        `7-Day Free Trial provisioned for ${res.restaurantName}!${res.invitationUrl ? ' Invitation link ready.' : ''}`
      );
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Trial activation failed');
    } finally {
      setActionBusy(false);
    }
  };

  const waMessage = `Hi ${booking.fullName}, this is RestroPilot regarding your request (${booking.bookingReference}) for ${booking.restaurantName}.`;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link to="/demo-bookings" className="inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Demo Bookings
        </Link>
      </div>

      <PageHeader
        title={`${booking.bookingReference} · ${booking.restaurantName}`}
        description={`${booking.fullName} · ${booking.city}${booking.state ? `, ${booking.state}` : ''} · ${booking.businessType}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <RequestTypeBadge type={booking.requestType} />
            <BookingStatusBadge status={booking.status} />
          </div>
        }
      />

      {actionMsg ? (
        <Card className="border-amber-500/40 bg-amber-500/10 p-3 text-xs font-medium text-foreground">
          {actionMsg}
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card className="p-5">
            <h3 className="text-sm font-bold text-foreground">Customer &amp; Lead Information</h3>
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">Full Name</span>
                <p className="font-semibold">{booking.fullName}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Phone / WhatsApp</span>
                <p className="font-mono font-semibold">{booking.phone}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Email</span>
                <p className="font-semibold">{booking.email ?? 'Not provided'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Language &amp; Tables</span>
                <p className="font-semibold">
                  {booking.preferredLanguage} · {booking.tableRange ?? 'Not specified'}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Interested Plan</span>
                <p className="font-semibold">{booking.interestedPlan ?? 'Not specified'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Source</span>
                <p className="font-semibold">{booking.source}</p>
              </div>
            </div>
            {booking.message ? (
              <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3 text-xs">
                <span className="font-bold text-muted-foreground">Customer Message:</span>
                <p className="mt-1 whitespace-pre-wrap text-foreground">{booking.message}</p>
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
              <a
                href={`tel:${booking.phone}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted"
              >
                <Phone className="h-3.5 w-3.5" />
                Call
              </a>
              <a
                href={buildWhatsAppUrl(waMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
              {booking.email ? (
                <a
                  href={`mailto:${booking.email}?subject=${encodeURIComponent(`RestroPilot Demo (${booking.bookingReference})`)}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Email
                </a>
              ) : null}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-bold text-foreground">
                Demo Slot (IST) &amp; Status Workflow
              </h3>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                  Date (IST)
                </label>
                <input
                  type="date"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                  Time Slot (IST)
                </label>
                <select
                  value={scheduleSlot}
                  onChange={(e) => setScheduleSlot(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs"
                >
                  {IST_SLOTS.map((s) => (
                    <option key={s.start} value={s.label}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                  Meeting Link (Google Meet / Zoom)
                </label>
                <input
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs"
                />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={actionBusy}
                onClick={() => void handleConfirmOrReschedule('CONFIRMED')}
              >
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                Confirm Slot
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={actionBusy}
                onClick={() => void handleConfirmOrReschedule('RESCHEDULED')}
              >
                Reschedule Slot
              </Button>
              <select
                value={booking.status}
                disabled={actionBusy}
                onChange={(e) => void handleStatusChange(e.target.value as DemoBookingStatus)}
                className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold"
              >
                {DEMO_BOOKING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    Status: {s}
                  </option>
                ))}
              </select>
            </div>
          </Card>

          <Card className="border-amber-500/30 bg-amber-500/5 p-5">
            <div className="flex items-center gap-2">
              <Rocket className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-bold text-foreground">
                Activate 7-Day Free Trial (Provision Restaurant)
              </h3>
            </div>
            {booking.convertedRestaurantId ? (
              <div className="mt-3 text-xs">
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                  Converted to Restaurant ID: {booking.convertedRestaurantId}
                </p>
                <Link
                  to={`/restaurants/${booking.convertedRestaurantId}`}
                  className="mt-2 inline-block font-bold text-amber-700 underline"
                >
                  Open Restaurant in Directory
                </Link>
              </div>
            ) : (
              <div className="mt-3 space-y-3 text-xs">
                <p className="text-muted-foreground">
                  Creates the restaurant tenant, assigns a 7-day trial subscription, and generates the Restaurant Admin onboarding invitation.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={trialPlan}
                    onChange={(e) => setTrialPlan(e.target.value as 'STARTER' | 'PROFESSIONAL')}
                    className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-semibold"
                  >
                    <option value="STARTER">Starter (₹499/mo)</option>
                    <option value="PROFESSIONAL">Professional (₹999/mo)</option>
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    disabled={actionBusy || !booking.email}
                    onClick={() => void handleActivateTrial()}
                  >
                    Activate 7-Day Trial
                  </Button>
                </div>
                {!booking.email ? (
                  <p className="text-[11px] text-rose-600">
                    Cannot provision trial: customer did not provide an email address.
                  </p>
                ) : null}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Card className="p-5">
            <h3 className="text-sm font-bold text-foreground">Internal Sales Notes</h3>
            <form onSubmit={(e) => void handleAddNote(e)} className="mt-3 flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add call summary or follow-up note..."
                className="h-9 flex-1 rounded-lg border border-border bg-background px-3 text-xs"
              />
              <Button type="submit" size="sm" disabled={actionBusy || !noteText.trim()}>
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
            <div className="mt-4 space-y-2.5">
              {notes.length === 0 ? (
                <p className="text-xs text-muted-foreground">No internal notes yet.</p>
              ) : (
                notes.map((n) => (
                  <div key={n.id} className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
                    <p className="text-foreground">{n.note}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {new Date(n.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-foreground">Activity Timeline</h3>
            <div className="mt-3 space-y-2.5 text-xs">
              {activities.map((a) => (
                <div key={a.id} className="border-l-2 border-amber-500/40 pl-3">
                  <p className="font-semibold text-foreground">{a.description}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {new Date(a.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-foreground">Email Notification Outbox</h3>
            <div className="mt-3 space-y-2 text-xs">
              {outbox.length === 0 ? (
                <p className="text-muted-foreground">No outbox records.</p>
              ) : (
                outbox.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                  >
                    <div>
                      <p className="font-semibold">
                        {o.notificationType} · {o.recipient ?? 'Admin'}
                      </p>
                      <p className="text-[10px] text-muted-foreground">{o.deliveryChannel}</p>
                    </div>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold">
                      {o.deliveryStatus}
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
