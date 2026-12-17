import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb, Button, Card, CardContent, ErrorState, PageHeader, SkeletonLoader } from '@restropilot/ui';
import { usePlatformMutations, useRestaurantDetails } from '../hooks/usePlatformData';

export function EditRestaurantPage() {
  const { restaurantId = '' } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, error } = useRestaurantDetails(restaurantId);
  const { updateRestaurantDetails } = usePlatformMutations();
  const [form, setForm] = React.useState({
    name: '',
    businessType: 'RESTAURANT',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    addressLine: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    gstin: '',
  });
  const [saveError, setSaveError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!data?.restaurant) return;
    const r = data.restaurant;
    setForm({
      name: r.name,
      businessType: r.businessType,
      contactName: r.contactName ?? '',
      contactEmail: r.contactEmail ?? '',
      contactPhone: r.contactPhone ?? '',
      addressLine: r.addressLine ?? '',
      city: r.city ?? '',
      state: r.state ?? '',
      postalCode: r.postalCode ?? '',
      country: r.country ?? 'India',
      timezone: r.timezone,
      currency: r.currency,
      gstin: r.gstin ?? '',
    });
  }, [data]);

  if (isLoading) return <SkeletonLoader lines={5} />;
  if (error || !data) return <ErrorState description={error instanceof Error ? error.message : 'Not found'} />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    try {
      await updateRestaurantDetails.mutateAsync({ restaurantId, payload: form });
      navigate(`/restaurants/${restaurantId}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to update restaurant');
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Breadcrumb items={[{ label: 'Restaurants' }, { label: data.restaurant.name }, { label: 'Edit' }]} />
      <PageHeader title={`Edit ${data.restaurant.name}`} description="Update business profile details." />
      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
            {saveError ? (
              <div className="sm:col-span-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                {saveError}
              </div>
            ) : null}
            <div>
              <label className="text-xs font-semibold">Restaurant Name</label>
              <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <label className="text-xs font-semibold">Business Type</label>
              <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.businessType} onChange={(e) => setForm({ ...form, businessType: e.target.value })} required />
            </div>
            <div>
              <label className="text-xs font-semibold">Contact Name</label>
              <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold">Contact Email</label>
              <input type="email" className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold">Contact Phone</label>
              <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold">GSTIN</label>
              <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold">Address</label>
              <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold">City</label>
              <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold">State</label>
              <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-3">
              <Button type="button" variant="outline" onClick={() => navigate(`/restaurants/${restaurantId}`)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateRestaurantDetails.isPending}>
                {updateRestaurantDetails.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
