import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CalendarCheck, ShieldCheck } from 'lucide-react';
import type {
  BookingDTO,
  ProblemDetails,
  ProviderType,
  ServiceCategoryDTO,
} from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { SlotPicker } from './SlotPicker';
import type { Availability } from './slots';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';

const bookingSchema = z.object({
  serviceCategoryId: z.string().min(1, 'Please select a care service'),
  scheduledStart: z.string().min(1, 'Please choose a start date and time'),
  durationHours: z.coerce
    .number()
    .int('Duration must be a whole number of hours')
    .min(1, 'Minimum shift duration is 1 hour')
    .max(24, 'Maximum single shift duration is 24 hours'),
  city: z.string().trim().min(2, 'City is required'),
  addressSummary: z.string().trim().min(5, 'Please provide the home address or landmark'),
  careRecipientName: z.string().trim().min(2, 'Care recipient name is required'),
  clinicalNotes: z.string().trim().max(1000, 'Clinical notes cannot exceed 1000 characters').optional(),
});

type BookingFormValues = z.infer<typeof bookingSchema>;

interface ProviderRateResponse {
  id: string;
  displayName?: string;
  name?: string;
  fullName?: string;
  city?: string;
  hourlyRateInr?: number;
  startingRateInr?: number;
}

export function BookingNewPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const providerId =
    searchParams.get('providerId') ??
    searchParams.get('nurseId') ??
    searchParams.get('agencyId') ??
    '';
  const rawType = searchParams.get('providerType');
  const providerType: ProviderType =
    rawType === 'AGENCY' || searchParams.has('agencyId') ? 'AGENCY' : 'INDEPENDENT_NURSE';
  const preselectedCategoryId = searchParams.get('serviceCategoryId') ?? '';

  const [submitError, setSubmitError] = useState<ProblemDetails | string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['service-categories'],
    queryFn: async () => {
      const res = await apiClient.get<ServiceCategoryDTO[] | { data: ServiceCategoryDTO[] }>(
        '/services/categories'
      );
      return Array.isArray(res.data) ? res.data : res.data.data ?? [];
    },
  });

  const providerQuery = useQuery({
    queryKey: ['booking-provider-info', providerType, providerId],
    enabled: Boolean(providerId),
    queryFn: async () => {
      const endpoint =
        providerType === 'AGENCY' ? `/agencies/${providerId}` : `/nurses/${providerId}`;
      const res = await apiClient.get<ProviderRateResponse>(endpoint);
      return res.data;
    },
  });

  const availabilityQuery = useQuery({
    queryKey: ['nurse-availability', providerId],
    enabled: Boolean(providerId) && providerType === 'INDEPENDENT_NURSE',
    // Refreshed while the form is open, so times other patients take disappear.
    refetchInterval: 15_000,
    queryFn: async () => (await apiClient.get<Availability>('/bookings/availability', { params: { nurseId: providerId } })).data,
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      serviceCategoryId: preselectedCategoryId,
      scheduledStart: '',
      durationHours: 4,
      city: '',
      addressSummary: '',
      careRecipientName: '',
      clinicalNotes: '',
    },
  });

  const categories = categoriesQuery.data ?? [];
  const selectedCategoryId = watch('serviceCategoryId');
  const durationHours = Number(watch('durationHours')) || 0;
  const scheduledStart = watch('scheduledStart');
  const setStart = useCallback(
    (value: string) => setValue('scheduledStart', value, { shouldValidate: Boolean(value) }),
    [setValue]
  );

  useEffect(() => {
    if (!selectedCategoryId && categories.length > 0) {
      setValue('serviceCategoryId', categories[0].id);
    }
  }, [categories, selectedCategoryId, setValue]);

  useEffect(() => {
    if (providerQuery.data?.city) {
      setValue('city', providerQuery.data.city);
    }
  }, [providerQuery.data?.city, setValue]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId),
    [categories, selectedCategoryId]
  );

  // Same rule as the server: the provider's rate, or the category base price if none is set.
  const hourlyRate =
    providerQuery.data?.hourlyRateInr ||
    providerQuery.data?.startingRateInr ||
    selectedCategory?.basePriceInr ||
    0;

  const serviceRateInr = Math.max(0, Math.round(hourlyRate * Math.max(1, durationHours)));
  const platformFeeInr = Math.round(serviceRateInr * 0.1);
  const totalAmountInr = serviceRateInr + platformFeeInr;

  const providerName =
    providerQuery.data?.displayName ??
    providerQuery.data?.name ??
    providerQuery.data?.fullName ??
    (providerType === 'AGENCY' ? 'Selected Nursing Agency' : 'Selected Verified Nurse');

  const onSubmit = async (values: BookingFormValues) => {
    setSubmitError(null);
    if (!providerId) {
      setSubmitError('Please select a nurse or agency from the platform before booking.');
      return;
    }

    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const payload = {
        providerType,
        nurseId: providerType === 'INDEPENDENT_NURSE' ? providerId : undefined,
        agencyId: providerType === 'AGENCY' ? providerId : undefined,
        serviceCategoryId: values.serviceCategoryId,
        scheduledStart: new Date(values.scheduledStart).toISOString(),
        durationHours: values.durationHours,
        city: values.city,
        addressSummary: values.addressSummary,
        careRecipientName: values.careRecipientName,
        clinicalNotes: values.clinicalNotes?.trim() || undefined,
      };

      const res = await apiClient.post<BookingDTO>('/bookings', payload, {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      });

      navigate(`/bookings/${res.data.id}`, { replace: true });
    } catch (err) {
      const problem = parseProblemDetails(err);
      setSubmitError(problem);
      if (problem.code === 'BOOKING_SLOT_UNAVAILABLE') await availabilityQuery.refetch();
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <TopNavBar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            to="/platform"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0E8492]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Platform</span>
          </Link>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Schedule Home Nursing Shift
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Booking with <span className="font-semibold text-slate-900">{providerName}</span>
          </p>
        </div>

        {categoriesQuery.isLoading ? (
          <LoadingSkeleton variant="card" count={2} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Booking Form */}
            <div className="min-w-0 lg:col-span-8">
              <Card>
                {submitError && (
                  <ErrorBanner
                    error={submitError}
                    onDismiss={() => setSubmitError(null)}
                    className="mb-6"
                  />
                )}

                <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
                  <Select
                    label="Service Category"
                    required
                    placeholder="Select a nursing service"
                    value={selectedCategoryId}
                    onChange={(value) => setValue('serviceCategoryId', value, { shouldValidate: true })}
                    error={errors.serviceCategoryId?.message}
                    options={categories.map((cat) => ({
                      value: cat.id,
                      label: cat.name,
                      description: cat.description,
                      hint: `₹${cat.basePriceInr.toLocaleString('en-IN')}/hr base`,
                    }))}
                  />

                  <Input
                    label="Shift Duration (Hours)"
                    type="number"
                    min={1}
                    max={24}
                    required
                    error={errors.durationHours?.message}
                    {...register('durationHours')}
                  />

                  {availabilityQuery.data?.isAvailable === false && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                      This nurse has marked themselves as not taking new work. A request may be declined.
                    </p>
                  )}
                  {availabilityQuery.isLoading ? (
                    <LoadingSkeleton variant="text" count={3} />
                  ) : (
                    <SlotPicker
                      value={scheduledStart}
                      onChange={setStart}
                      durationHours={durationHours}
                      availability={availabilityQuery.data}
                      error={errors.scheduledStart?.message}
                    />
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Care Recipient Name"
                      type="text"
                      placeholder="e.g. Suresh Sharma"
                      required
                      error={errors.careRecipientName?.message}
                      {...register('careRecipientName')}
                    />

                    <Input
                      label="City"
                      type="text"
                      placeholder="e.g. Bengaluru"
                      required
                      error={errors.city?.message}
                      {...register('city')}
                    />
                  </div>

                  <Input
                    label="Home Visit Address"
                    type="text"
                    placeholder="House/Flat No, Street, Locality, Landmark"
                    required
                    error={errors.addressSummary?.message}
                    {...register('addressSummary')}
                  />

                  <div>
                    <label
                      htmlFor="clinicalNotes"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      Clinical Notes &amp; Care Instructions
                    </label>
                    <textarea
                      id="clinicalNotes"
                      rows={4}
                      placeholder="Share mobility needs, post-op dressing requirements, allergies, or equipment at home..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E8492] focus:outline-none focus:ring-2 focus:ring-[#0E8492]/25"
                      {...register('clinicalNotes')}
                    />
                    {errors.clinicalNotes && (
                      <p className="mt-1.5 text-xs font-medium text-red-700">
                        {errors.clinicalNotes.message}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={isSubmitting}
                    leftIcon={<CalendarCheck className="h-5 w-5" />}
                  >
                    Confirm &amp; Request Booking
                  </Button>
                </form>
              </Card>
            </div>

            {/* Fee Breakdown Sidebar */}
            <div className="lg:col-span-4">
              <Card className="sticky top-24">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Fee Breakdown
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Transparent pricing with no hidden charges
                </p>

                <dl className="mt-5 space-y-3 text-sm">
                  <div className="flex items-center justify-between text-slate-600">
                    <dt>
                      Service Rate ({durationHours} hrs × ₹{hourlyRate.toLocaleString('en-IN')})
                    </dt>
                    <dd className="font-medium text-slate-900 tabular-nums">
                      ₹{serviceRateInr.toLocaleString('en-IN')}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <dt>Platform Fee (10%)</dt>
                    <dd className="font-medium text-slate-900 tabular-nums">
                      ₹{platformFeeInr.toLocaleString('en-IN')}
                    </dd>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                    <dt className="font-semibold text-slate-900">Total Payable</dt>
                    <dd className="font-display text-2xl font-bold text-[#1E3C66] tabular-nums">
                      ₹{totalAmountInr.toLocaleString('en-IN')}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 rounded-xl bg-[#EFFCFC] border border-teal-200 p-3.5 text-xs text-[#0F6976] flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    You can complete payment via Razorpay on the next screen once your booking
                    request is created.
                  </span>
                </div>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default BookingNewPage;
