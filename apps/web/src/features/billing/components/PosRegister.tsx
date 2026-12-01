import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Building2,
  FileText,
  Minus,
  Pill,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Stethoscope,
  Syringe,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PrintDocumentDialog } from '@/components/print-document-button';
import { formatSessionDate, formatSessionTime } from '@/features/sessions/utils/session-formatters';
import { api, ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';

type Patient = {
  id: string;
  fullName: string;
  patientNumber: string;
  phone?: string;
};

type Service = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price: string;
  active: boolean;
};

type PrescriptionItem = {
  medicine_name: string;
  strength?: string | null;
  dose?: string | null;
  frequency?: string | null;
  duration?: string | null;
  instructions?: string | null;
};

type Prescription = {
  id: string;
  status: string;
  items: PrescriptionItem[];
};

/** An appointment whose prescription is signed and that has not been billed yet. */
type BillableAppointment = {
  appointmentId: string;
  bookingReference: string;
  queueDisplay: string;
  patientId: string;
  patientName: string;
  patientNumber: string;
  sessionId: string;
  doctorId: string;
  doctorName: string;
  localDate: string;
  startAt: string;
  endAt: string;
  signedAt: string | null;
  medicines: Array<{ medicine_name: string; dose: string | null; frequency: string | null }>;
};

function sessionOptionLabel(a: BillableAppointment): string {
  return `${formatSessionDate(a.localDate)} · ${formatSessionTime(a.startAt, a.endAt)}`;
}

function appointmentOptionLabel(a: BillableAppointment): string {
  return `${a.patientName} (${a.patientNumber}) · ${a.bookingReference}`;
}

/** First item for each key, in the original order. */
function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Map<string, T>();
  for (const item of items) if (!seen.has(key(item))) seen.set(key(item), item);
  return [...seen.values()];
}

const CONTEXT_SELECT_CLASS =
  'h-8 w-full min-w-0 rounded-md border border-input bg-background px-3 text-xs focus:ring-1 focus:ring-primary disabled:cursor-not-allowed disabled:opacity-50';

export type CartItem = {
  clientId: string;
  serviceId: string;
  name: string;
  code: string;
  quantity: number;
  unitPrice: string;
  discount: string;
};

type PaymentMethod = 'CASH' | 'CARD_EXTERNAL' | 'BANK_TRANSFER';

type CompletedSale = {
  invoiceId: string;
  invoiceNumber: string;
  receiptId?: string;
  receiptNumber?: string;
  patientName: string;
  grandTotal: string;
  paidAmount: string;
  changeAmount: string;
  method: string;
};

type CategoryKey = 'ALL' | 'CONSULT' | 'MEDS' | 'PROCEDURES' | 'LAB' | 'OTHER';

function getCategory(svc: Service): CategoryKey {
  const code = svc.code.toUpperCase();
  const name = svc.name.toLowerCase();
  if (code.includes('DOC') || code.includes('CONSULT') || code.includes('CLINIC') || name.includes('consult')) {
    return 'CONSULT';
  }
  if (code.includes('MED') || name.includes('medicine') || name.includes('pharmacy') || name.includes('drug')) {
    return 'MEDS';
  }
  if (code.includes('NURSING') || code.includes('PROCEDURE') || name.includes('dressing') || name.includes('procedure')) {
    return 'PROCEDURES';
  }
  if (code.includes('LAB') || code.includes('TEST') || name.includes('lab') || name.includes('investigation') || name.includes('blood')) {
    return 'LAB';
  }
  return 'OTHER';
}

/** Fees and certificates are charged once per visit, so they have no quantity control. */
function needsQuantity(svc: { code: string; name: string }): boolean {
  const code = svc.code.toUpperCase();
  return (
    !['DOC_CONSULT', 'CLINIC_FEE', 'MEDICAL_CERTIFICATE'].includes(code) &&
    !/\b(fees?|consultation|certificate)\b/i.test(svc.name)
  );
}

/** Lines every visit starts with: the doctor consultation fee and the clinic / facility fee. */
function standardVisitServices(services: Service[]): Array<{ svc: Service; fallbackPrice: string }> {
  const find = (code: string, word: string) =>
    services.find((s) => s.code === code) ?? services.find((s) => s.name.toLowerCase().includes(word));
  const doc = find('DOC_CONSULT', 'doctor');
  const clinic = find('CLINIC_FEE', 'clinic');
  const lines: Array<{ svc: Service; fallbackPrice: string }> = [];
  if (doc) lines.push({ svc: doc, fallbackPrice: '1500.00' });
  if (clinic && clinic.id !== doc?.id) lines.push({ svc: clinic, fallbackPrice: '500.00' });
  return lines;
}

function standardVisitCart(services: Service[]): CartItem[] {
  return standardVisitServices(services).map(({ svc, fallbackPrice }) => ({
    clientId: crypto.randomUUID(),
    serviceId: svc.id,
    name: svc.name,
    code: svc.code,
    quantity: 1,
    unitPrice: svc.price ?? fallbackPrice,
    discount: '0.00',
  }));
}

function getServiceIcon(category: CategoryKey) {
  switch (category) {
    case 'CONSULT':
      return <Stethoscope className="size-4 text-emerald-600 dark:text-emerald-400" />;
    case 'MEDS':
      return <Pill className="size-4 text-sky-600 dark:text-sky-400" />;
    case 'PROCEDURES':
      return <Syringe className="size-4 text-amber-600 dark:text-amber-400" />;
    case 'LAB':
      return <Sparkles className="size-4 text-purple-600 dark:text-purple-400" />;
    default:
      return <Receipt className="size-4 text-muted-foreground" />;
  }
}

/** One order slip line, kept on a single row. */
function CartLine({
  item,
  onUpdate,
  onRemove,
}: {
  item: CartItem;
  onUpdate: (clientId: string, patch: Partial<CartItem>) => void;
  onRemove: (clientId: string) => void;
}) {
  const lineTotal = Math.max(0, item.quantity * (Number(item.unitPrice) || 0) - (Number(item.discount) || 0));
  return (
    <div className="flex items-center gap-1.5 py-1.5 text-xs sm:gap-2">
      <p className="min-w-0 flex-1 leading-tight font-medium break-words text-foreground" title={item.code}>
        {item.name}
      </p>
      {needsQuantity(item) ? (
        <div className="flex w-14 shrink-0 items-center rounded-md sm:w-16 border border-input bg-background">
          <button
            type="button"
            onClick={() =>
              item.quantity > 1
                ? onUpdate(item.clientId, { quantity: item.quantity - 1 })
                : onRemove(item.clientId)
            }
            aria-label={`Decrease quantity of ${item.name}`}
            className="p-1 hover:bg-muted text-muted-foreground cursor-pointer"
          >
            <Minus className="size-3" />
          </button>
          <span className="flex-1 text-center font-mono font-medium text-xs">{item.quantity}</span>
          <button
            type="button"
            onClick={() => onUpdate(item.clientId, { quantity: item.quantity + 1 })}
            aria-label={`Increase quantity of ${item.name}`}
            className="p-1 hover:bg-muted text-muted-foreground cursor-pointer"
          >
            <Plus className="size-3" />
          </button>
        </div>
      ) : null}
      <Input
        type="text"
        value={item.unitPrice}
        onChange={(e) => onUpdate(item.clientId, { unitPrice: e.target.value })}
        placeholder="Price"
        aria-label={`Price of ${item.name}`}
        className="h-7 w-16 shrink-0 px-1.5 text-right font-mono text-xs"
      />
      <span className="w-16 shrink-0 text-right sm:w-[4.5rem] font-mono font-semibold text-foreground">
        {lineTotal.toFixed(2)}
      </span>
      <button
        type="button"
        onClick={() => onRemove(item.clientId)}
        aria-label={`Remove ${item.name}`}
        className="shrink-0 text-muted-foreground hover:text-destructive cursor-pointer p-0.5"
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}

export function PosRegister({
  onInvoiceCreated,
  onSwitchToInvoices,
}: {
  onInvoiceCreated?: () => void;
  onSwitchToInvoices?: () => void;
}) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  // Active selections
  const [patientId, setPatientId] = useState('');
  const [patientSearch, setPatientSearch] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [rx, setRx] = useState<Prescription | null>(null);
  const [billable, setBillable] = useState<BillableAppointment[]>([]);
  // Doctor -> session -> queue number narrow the appointment list step by step.
  const [visitDoctorId, setVisitDoctorId] = useState('');
  const [visitSessionId, setVisitSessionId] = useState('');
  const [visitQueue, setVisitQueue] = useState('');

  // Signed-prescription appointments waiting for billing (the cashier bills them here).
  const loadBillable = () => {
    void api<{ items: BillableAppointment[] }>('/clinic/billing/billable-appointments', { toast: false })
      .then((data) => setBillable(data.items ?? []))
      .catch(() => setBillable([]));
  };
  useEffect(() => {
    loadBillable();
  }, []);

  const selectedAppointment = useMemo(
    () => billable.find((a) => a.appointmentId === appointmentId) ?? null,
    [billable, appointmentId],
  );
  const doctorOptions = useMemo(
    () => uniqueBy(billable, (a) => a.doctorId).sort((a, b) => a.doctorName.localeCompare(b.doctorName)),
    [billable],
  );
  const sessionOptions = useMemo(
    () =>
      uniqueBy(
        billable.filter((a) => a.doctorId === visitDoctorId),
        (a) => a.sessionId,
      ).sort((a, b) => b.startAt.localeCompare(a.startAt)),
    [billable, visitDoctorId],
  );
  const queueOptions = useMemo(
    () =>
      uniqueBy(
        billable.filter((a) => a.sessionId === visitSessionId),
        (a) => a.queueDisplay,
      ).sort((a, b) => Number(a.queueDisplay) - Number(b.queueDisplay)),
    [billable, visitSessionId],
  );
  const appointmentOptions = useMemo(
    () => billable.filter((a) => a.sessionId === visitSessionId && a.queueDisplay === visitQueue),
    [billable, visitSessionId, visitQueue],
  );

  const handleSelectAppointment = (id: string) => {
    setError(null);
    setAppointmentId(id);
    const appt = billable.find((a) => a.appointmentId === id);
    if (!appt) return;
    // The invoice must be for the appointment's patient, so select them too.
    setPatients((prev) =>
      prev.some((p) => p.id === appt.patientId)
        ? prev
        : [{ id: appt.patientId, fullName: appt.patientName, patientNumber: appt.patientNumber }, ...prev],
    );
    setPatientSearch('');
    setPatientId(appt.patientId);
  };

  /** Unlinks the appointment, and the patient it filled in, when an earlier choice changes. */
  const unlinkAppointment = () => {
    if (selectedAppointment && patientId === selectedAppointment.patientId) setPatientId('');
    setAppointmentId('');
  };

  const handleSelectDoctor = (id: string) => {
    unlinkAppointment();
    setVisitDoctorId(id);
    setVisitSessionId('');
    setVisitQueue('');
  };

  const handleSelectSession = (id: string) => {
    unlinkAppointment();
    setVisitSessionId(id);
    setVisitQueue('');
  };

  const handleSelectQueue = (queue: string) => {
    unlinkAppointment();
    setVisitQueue(queue);
    const matches = billable.filter((a) => a.sessionId === visitSessionId && a.queueDisplay === queue);
    if (matches.length === 1) handleSelectAppointment(matches[0]!.appointmentId);
  };

  const resetVisit = () => {
    setAppointmentId('');
    setVisitDoctorId('');
    setVisitSessionId('');
    setVisitQueue('');
  };

  // Cart
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('ALL');
  const [serviceSearch, setServiceSearch] = useState('');

  // Payment
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [tenderedInput, setTenderedInput] = useState('');

  // Processing & Feedback
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedSale, setCompletedSale] = useState<CompletedSale | null>(null);
  const [printPreview, setPrintPreview] = useState<{ path: string; title: string } | null>(null);

  // Load patients and billing services on mount
  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const [patientsData, servicesData] = await Promise.all([
          api<{ items: Patient[] }>('/clinic/patients?limit=100&status=ACTIVE'),
          api<{ items: Service[] }>('/clinic/billing/services'),
        ]);
        setPatients(patientsData.items ?? []);
        const active = (servicesData.items ?? []).filter((s) => s.active);
        setServices(active);

        // Pre-seed cart with the standard visit fees if empty
        const initial = standardVisitCart(active);
        if (initial.length > 0) {
          setCart(initial);
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to load POS data');
      } finally {
        setLoading(false);
      }
    }
    void init();
  }, []);

  // Check for prescriptions whenever appointmentId is entered
  useEffect(() => {
    const trimmed = appointmentId.trim();
    if (!trimmed || trimmed.length < 32) {
      setRx(null);
      return;
    }
    void api<Prescription | null>(`/clinic/appointments/${trimmed}/prescription`, { toast: false })
      .then((data) => setRx(data))
      .catch(() => setRx(null));
  }, [appointmentId]);

  // Selected patient details
  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === patientId),
    [patients, patientId],
  );

  // Filtered patients for dropdown/search
  const filteredPatients = useMemo(() => {
    if (!patientSearch.trim()) return patients.slice(0, 30);
    const q = patientSearch.toLowerCase();
    return patients
      .filter((p) => p.fullName.toLowerCase().includes(q) || p.patientNumber.toLowerCase().includes(q))
      .slice(0, 30);
  }, [patients, patientSearch]);

  // Filtered services for catalog grid
  const filteredServices = useMemo(() => {
    return services.filter((s) => {
      const matchCat = activeCategory === 'ALL' || getCategory(s) === activeCategory;
      const matchSearch =
        !serviceSearch.trim() ||
        s.name.toLowerCase().includes(serviceSearch.toLowerCase()) ||
        s.code.toLowerCase().includes(serviceSearch.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [services, activeCategory, serviceSearch]);

  // Cart operations
  const addToCart = (svc: Service) => {
    setError(null);
    setCart((prev) => {
      const existing = prev.find((item) => item.serviceId === svc.id);
      if (existing) {
        if (!needsQuantity(svc)) return prev;
        return prev.map((item) =>
          item.serviceId === svc.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [
        ...prev,
        {
          clientId: crypto.randomUUID(),
          serviceId: svc.id,
          name: svc.name,
          code: svc.code,
          quantity: 1,
          unitPrice: svc.price ?? '0.00',
          discount: '0.00',
        },
      ];
    });
  };

  const updateCartItem = (clientId: string, patch: Partial<CartItem>) => {
    setCart((prev) =>
      prev.map((item) => (item.clientId === clientId ? { ...item, ...patch } : item)),
    );
  };

  const removeCartItem = (clientId: string) => {
    setCart((prev) => prev.filter((item) => item.clientId !== clientId));
  };

  const clearCart = () => {
    setCart([]);
    setError(null);
  };

  const loadStandardVisit = () => {
    setCart(standardVisitCart(services));
  };

  // The slip keeps the standard fees on top and lists everything else in a scrollable section.
  const standardServiceIds = useMemo(
    () => new Set(standardVisitServices(services).map(({ svc }) => svc.id)),
    [services],
  );
  const standardLines = cart.filter((item) => standardServiceIds.has(item.serviceId));
  const additionalLines = cart.filter((item) => !standardServiceIds.has(item.serviceId));

  // Financial calculations
  const subtotal = useMemo(() => {
    return cart.reduce((acc, item) => {
      const amt = Number(item.unitPrice) || 0;
      const qty = Math.max(1, item.quantity || 1);
      return acc + amt * qty;
    }, 0);
  }, [cart]);

  const discountTotal = useMemo(() => {
    return cart.reduce((acc, item) => {
      const disc = Number(item.discount) || 0;
      return acc + disc;
    }, 0);
  }, [cart]);

  const grandTotal = useMemo(() => {
    return Math.max(0, subtotal - discountTotal);
  }, [subtotal, discountTotal]);

  // Cash tendered calculation
  const tenderedNumber = Number(tenderedInput) || grandTotal;
  const changeDue = Math.max(0, tenderedNumber - grandTotal);
  const isShortCash = paymentMethod === 'CASH' && tenderedInput.trim() !== '' && Number(tenderedInput) < grandTotal;

  // Checkout Handler: Charge & Issue Receipt
  const handleChargeAndIssue = async () => {
    setError(null);
    if (!patientId) {
      const message = 'Please select a patient before charging the bill.';
      setError(message);
      notify.validation(message);
      return;
    }
    if (cart.length === 0) {
      const message = 'Cart is empty. Please add at least one item from the catalog.';
      setError(message);
      notify.validation(message);
      return;
    }
    if (isShortCash) {
      const message = 'Tendered cash is less than the Grand Total.';
      setError(message);
      notify.validation(message);
      return;
    }

    setProcessing(true);
    try {
      // Step 1: Create Invoice
      const created = await api<{ id: string }>('/clinic/invoices', {
        method: 'POST',
        json: {
          patientId,
          appointmentId: appointmentId.trim() || undefined,
          items: cart.map((item) => ({
            serviceId: item.serviceId,
            quantity: item.quantity,
            unitPrice: item.unitPrice.trim() || '0.00',
            discount: item.discount.trim() || '0.00',
          })),
        },
      });

      // Step 2: Issue Invoice (locks and gives sequential INV-...)
      const issued = await api<{
        id: string;
        invoiceNumber: string;
        invoiceTotal: string;
      }>(`/clinic/invoices/${created.id}/issue`, {
        method: 'POST',
        json: {},
      });

      // Step 3: Record Payment & Settle
      const paid = await api<{
        id: string;
        invoiceNumber: string;
        payments: Array<{ id: string; receipt_number: string; amount: string; method: string }>;
      }>(`/clinic/invoices/${created.id}/payments`, {
        method: 'POST',
        json: {
          amount: grandTotal.toFixed(2),
          method: paymentMethod,
          idempotencyKey: crypto.randomUUID(),
        },
      });

      const receipt = paid.payments?.[0];

      setCompletedSale({
        invoiceId: issued.id,
        invoiceNumber: issued.invoiceNumber,
        receiptId: receipt?.id,
        receiptNumber: receipt?.receipt_number,
        patientName: selectedPatient?.fullName ?? 'Patient',
        grandTotal: grandTotal.toFixed(2),
        paidAmount: grandTotal.toFixed(2),
        changeAmount: changeDue.toFixed(2),
        method: paymentMethod,
      });

      onInvoiceCreated?.();
      loadBillable();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to process POS checkout');
    } finally {
      setProcessing(false);
    }
  };

  // Save Draft (Pay Later) Handler
  const handleSaveDraft = async () => {
    setError(null);
    if (!patientId) {
      const message = 'Please select a patient before saving draft.';
      setError(message);
      notify.validation(message);
      return;
    }
    if (cart.length === 0) {
      const message = 'Cart is empty. Please add items to invoice.';
      setError(message);
      notify.validation(message);
      return;
    }

    setProcessing(true);
    try {
      await api<{ id: string }>('/clinic/invoices', {
        method: 'POST',
        json: {
          patientId,
          appointmentId: appointmentId.trim() || undefined,
          items: cart.map((item) => ({
            serviceId: item.serviceId,
            quantity: item.quantity,
            unitPrice: item.unitPrice.trim() || '0.00',
            discount: item.discount.trim() || '0.00',
          })),
        },
      });

      onInvoiceCreated?.();
      loadBillable();
      onSwitchToInvoices?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save draft invoice');
    } finally {
      setProcessing(false);
    }
  };

  const handleNextPatient = () => {
    setCompletedSale(null);
    setPatientId('');
    resetVisit();
    setRx(null);
    setTenderedInput('');
    loadStandardVisit();
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* ======================================================== */}
      {/* LEFT PANEL: Patient Selection & Service Catalog (7 cols) */}
      {/* ======================================================== */}
      <div className="min-w-0 space-y-4 xl:col-span-7">
        {/* Patient & Appointment Context Card */}
        <Card className="border-border shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <UserCheck className="size-4 text-primary" />
                Patient & Visit Context
              </span>
              {selectedPatient ? (
                <Badge tone="active" className="font-mono text-xs">
                  {selectedPatient.patientNumber}
                </Badge>
              ) : null}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              {/* Patient Selector with Search */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground">Select Patient *</Label>
                  {patientSearch ? (
                    <button
                      type="button"
                      onClick={() => setPatientSearch('')}
                      className="text-[10px] text-muted-foreground hover:underline"
                    >
                      Clear search
                    </button>
                  ) : null}
                </div>
                <Input
                  placeholder="Type name or phone to filter..."
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  className="h-7 text-xs mb-1"
                />
                <select
                  className="h-8 w-full rounded-md border border-input bg-background px-3 text-xs focus:ring-1 focus:ring-primary"
                  value={patientId}
                  onChange={(e) => {
                    setPatientId(e.target.value);
                    // An appointment belongs to one patient; picking someone else unlinks it.
                    if (selectedAppointment && selectedAppointment.patientId !== e.target.value) {
                      resetVisit();
                    }
                  }}
                >
                  <option value="">-- Choose Patient ({filteredPatients.length} shown) --</option>
                  {selectedPatient && !filteredPatients.includes(selectedPatient) ? (
                    <option value={selectedPatient.id}>
                      {selectedPatient.fullName} ({selectedPatient.patientNumber})
                    </option>
                  ) : null}
                  {filteredPatients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.patientNumber})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Appointment with a signed prescription, waiting for billing */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Appointment (Optional) ·{' '}
                  {billable.length ? `${billable.length} ready for billing` : 'no signed prescriptions waiting'}
                </Label>
                <button
                  type="button"
                  onClick={loadBillable}
                  className="text-[10px] text-muted-foreground hover:underline"
                >
                  Refresh list
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="pos-visit-doctor" className="text-xs text-muted-foreground">
                    Doctor
                  </Label>
                  <select
                    id="pos-visit-doctor"
                    className={CONTEXT_SELECT_CLASS}
                    value={visitDoctorId}
                    disabled={doctorOptions.length === 0}
                    onChange={(e) => handleSelectDoctor(e.target.value)}
                  >
                    <option value="">-- Select Doctor --</option>
                    {doctorOptions.map((a) => (
                      <option key={a.doctorId} value={a.doctorId}>
                        {a.doctorName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pos-visit-session" className="text-xs text-muted-foreground">
                    Consultation Session
                  </Label>
                  <select
                    id="pos-visit-session"
                    className={CONTEXT_SELECT_CLASS}
                    value={visitSessionId}
                    disabled={!visitDoctorId}
                    onChange={(e) => handleSelectSession(e.target.value)}
                  >
                    <option value="">-- Select Consultation Session --</option>
                    {sessionOptions.map((a) => (
                      <option key={a.sessionId} value={a.sessionId}>
                        {sessionOptionLabel(a)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pos-visit-queue" className="text-xs text-muted-foreground">
                    Queue Number
                  </Label>
                  <select
                    id="pos-visit-queue"
                    className={CONTEXT_SELECT_CLASS}
                    value={visitQueue}
                    disabled={!visitSessionId}
                    onChange={(e) => handleSelectQueue(e.target.value)}
                  >
                    <option value="">-- Select Queue Number --</option>
                    {queueOptions.map((a) => (
                      <option key={a.queueDisplay} value={a.queueDisplay}>
                        {a.queueDisplay}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pos-visit-appointment" className="text-xs text-muted-foreground">
                    Patient Appointment
                  </Label>
                  <select
                    id="pos-visit-appointment"
                    className={CONTEXT_SELECT_CLASS}
                    value={appointmentId}
                    disabled={!visitQueue}
                    onChange={(e) =>
                      e.target.value ? handleSelectAppointment(e.target.value) : unlinkAppointment()
                    }
                  >
                    <option value="">-- Select Patient Appointment --</option>
                    {appointmentOptions.map((a) => (
                      <option key={a.appointmentId} value={a.appointmentId}>
                        {appointmentOptionLabel(a)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Prescriptions Notice Pill if Detected */}
            {rx && rx.items.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-500/30 bg-teal-500/10 p-2.5 text-xs text-teal-950 dark:text-teal-200">
                <div className="flex items-center gap-2">
                  <Pill className="size-4 text-teal-600 dark:text-teal-400" />
                  <span>
                    <strong className="font-semibold">{rx.items.length} Doctor Prescribed Medicines</strong> detected for this visit:{' '}
                    {rx.items
                      .map((item) => [item.medicine_name, item.dose, item.frequency].filter(Boolean).join(' '))
                      .join(', ')}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs bg-background/80"
                  onClick={() => {
                    const medSvc = services.find((s) => s.code === 'MEDICINES');
                    if (medSvc) addToCart(medSvc);
                  }}
                >
                  Include Medicines in Bill
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Service Catalog Section */}
        <Card className="border-border shadow-xs">
          <CardHeader className="space-y-3 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                Service & Item Catalog
              </CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={loadStandardVisit}
                className="h-7 text-xs text-muted-foreground hover:text-foreground gap-1"
              >
                <RotateCcw className="size-3" />
                Reset Standard Visit
              </Button>
            </div>

            {/* Category Filter Pills & Search */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['ALL', 'All Items'],
                    ['CONSULT', 'Consultation'],
                    ['MEDS', 'Medicines'],
                    ['PROCEDURES', 'Procedures'],
                    ['LAB', 'Lab Tests'],
                  ] as const
                ).map(([cat, label]) => (
                  <Button
                    key={cat}
                    type="button"
                    size="sm"
                    variant={activeCategory === cat ? 'default' : 'outline'}
                    onClick={() => setActiveCategory(cat)}
                    className="h-7 px-2.5 text-xs cursor-pointer"
                  >
                    {label}
                  </Button>
                ))}
              </div>

              <div className="relative sm:w-48">
                <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  placeholder="Search catalog..."
                  className="h-7 pl-7 text-xs"
                />
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="flex h-36 items-center justify-center text-xs text-muted-foreground gap-2">
                <RefreshCw className="size-4 animate-spin text-primary" />
                <span>Loading catalog services...</span>
              </div>
            ) : (
              /* Catalog table */
              <Table containerClassName="max-h-[420px] overflow-y-auto rounded-lg border border-border">
                <TableHeader className="sticky top-0 z-10 bg-muted">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="h-8 px-3">Service / Item</TableHead>
                    <TableHead className="hidden h-8 px-3 sm:table-cell">Code</TableHead>
                    <TableHead className="h-8 px-3 text-right">Price (LKR)</TableHead>
                    <TableHead className="h-8 w-20 px-3 text-right">
                      <span className="sr-only">Add to bill</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredServices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-xs text-muted-foreground">
                        No services found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredServices.map((svc) => {
                      const isInCart = cart.some((c) => c.serviceId === svc.id);
                      const alreadyAdded = isInCart && !needsQuantity(svc);
                      return (
                        <TableRow key={svc.id} className={isInCart ? 'bg-primary/5 dark:bg-primary/10' : undefined}>
                          <TableCell className="px-3 py-1.5 whitespace-normal" title={svc.description ?? undefined}>
                            <div className="flex items-center gap-2">
                              <span className="shrink-0">{getServiceIcon(getCategory(svc))}</span>
                              <span className="text-xs font-medium text-foreground">{svc.name}</span>
                            </div>
                          </TableCell>
                          <TableCell className="hidden px-3 py-1.5 font-mono text-[10px] text-muted-foreground sm:table-cell">
                            {svc.code}
                          </TableCell>
                          <TableCell className="px-3 py-1.5 text-right text-xs font-semibold tabular-nums">
                            {Number(svc.price).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="px-3 py-1.5 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              disabled={alreadyAdded}
                              onClick={() => addToCart(svc)}
                              aria-label={alreadyAdded ? `${svc.name} added` : `Add ${svc.name}`}
                              className="cursor-pointer text-primary"
                            >
                              {alreadyAdded ? (
                                'Added'
                              ) : (
                                <>
                                  <Plus className="size-3" /> Add
                                </>
                              )}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ======================================================== */}
      {/* RIGHT PANEL: Live POS Order Slip & Checkout (5 cols)     */}
      {/* ======================================================== */}
      <div className="min-w-0 space-y-4 xl:col-span-5">
        <Card className="border-border shadow-md sticky top-6">
          <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <Receipt className="size-4 text-primary" />
                POS Order Slip
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {selectedPatient ? selectedPatient.fullName : 'No patient selected'}
              </p>
            </div>
            {cart.length > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearCart}
                className="h-7 text-xs text-destructive hover:bg-destructive/10"
              >
                Clear
              </Button>
            ) : null}
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            {error ? (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            {/* Cart lines: standard visit fees first, then a scrollable list of everything else */}
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                <Receipt className="size-8 opacity-40 mb-1" />
                <p className="text-xs font-medium">Cart is empty</p>
                <p className="text-[11px]">Click items from the catalog to add them.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {standardLines.length > 0 ? (
                  <div className="divide-y divide-border/60">
                    {standardLines.map((item) => (
                      <CartLine
                        key={item.clientId}
                        item={item}
                        onUpdate={updateCartItem}
                        onRemove={removeCartItem}
                      />
                    ))}
                  </div>
                ) : null}
                <div className="space-y-1 border-t border-border pt-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    Additional services &amp; items
                    {additionalLines.length > 0 ? ` (${additionalLines.length})` : ''}
                  </p>
                  {additionalLines.length === 0 ? (
                    <p className="py-2 text-[11px] text-muted-foreground">
                      Add services or items from the catalog.
                    </p>
                  ) : (
                    <div className="max-h-[200px] divide-y divide-border/60 overflow-y-auto pr-1">
                      {additionalLines.map((item) => (
                        <CartLine
                          key={item.clientId}
                          item={item}
                          onUpdate={updateCartItem}
                          onRemove={removeCartItem}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Financial Summary */}
            <div className="border-t border-border pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="font-mono">LKR {subtotal.toFixed(2)}</span>
              </div>
              {discountTotal > 0 ? (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Discounts</span>
                  <span className="font-mono">- LKR {discountTotal.toFixed(2)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-base font-bold text-foreground pt-1 border-t border-border">
                <span>Grand Total</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  LKR {grandTotal.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-2 pt-2 border-t border-border">
              <Label className="text-xs text-muted-foreground">Payment Method</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['CASH', 'Cash', Banknote],
                    ['CARD_EXTERNAL', 'Card (POS)', CreditCard],
                    ['BANK_TRANSFER', 'Bank Transfer', Building2],
                  ] as const
                ).map(([m, label, Icon]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`flex flex-col items-center justify-center p-2 rounded-lg border text-xs gap-1 transition-all cursor-pointer ${
                      paymentMethod === m
                        ? 'border-primary bg-primary/10 text-primary font-semibold'
                        : 'border-border text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    <Icon className="size-4" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {/* Cash Tender & Change Due Helper */}
              {paymentMethod === 'CASH' ? (
                <div className="rounded-lg border border-border bg-muted/40 p-2.5 space-y-2 mt-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Cash Tendered (LKR):</span>
                    <Input
                      type="number"
                      value={tenderedInput}
                      onChange={(e) => setTenderedInput(e.target.value)}
                      placeholder={grandTotal.toFixed(2)}
                      className="h-7 w-28 text-right font-mono text-xs"
                    />
                  </div>

                  {/* Quick Tender Pills */}
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setTenderedInput(grandTotal.toFixed(2))}
                      className="h-6 text-[10px] px-1.5"
                    >
                      Exact
                    </Button>
                    {[500, 1000, 2000, 5000].map((val) => (
                      <Button
                        key={val}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setTenderedInput(String(val))}
                        className="h-6 text-[10px] px-1.5 font-mono"
                      >
                        +{val}
                      </Button>
                    ))}
                  </div>

                  {/* Change Due Display */}
                  <div className="flex items-center justify-between pt-1 text-xs border-t border-border/60">
                    <span className="font-medium text-muted-foreground">Change Due:</span>
                    <span
                      className={`font-mono font-bold ${
                        isShortCash ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isShortCash ? 'Insufficient Cash' : `LKR ${changeDue.toFixed(2)}`}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
              <Button
                type="button"
                size="lg"
                disabled={processing || cart.length === 0 || !patientId}
                onClick={() => void handleChargeAndIssue()}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer gap-2"
              >
                <CheckCircle2 className="size-4" />
                {processing ? 'Processing Sale...' : `Charge & Issue (LKR ${grandTotal.toFixed(2)})`}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={processing || cart.length === 0 || !patientId}
                onClick={() => void handleSaveDraft()}
                className="w-full text-xs cursor-pointer"
              >
                Save as Draft (Pay Later)
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ======================================================== */}
      {/* MODAL: POS Receipt & Completion Dialog                   */}
      {/* ======================================================== */}
      {completedSale ? (
        <Dialog
          open={!printPreview}
          onOpenChange={(open) => {
            if (!open && !printPreview) handleNextPatient();
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader className="text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 mb-2">
                <CheckCircle2 className="size-6" />
              </div>
              <DialogTitle className="text-lg font-bold">Payment Settled Successfully!</DialogTitle>
              <DialogDescription className="text-xs">
                Invoice and payment receipt have been recorded.
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Patient:</span>
                <span className="font-semibold">{completedSale.patientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Invoice No:</span>
                <span className="font-mono font-medium">{completedSale.invoiceNumber}</span>
              </div>
              {completedSale.receiptNumber ? (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Receipt No:</span>
                  <span className="font-mono font-medium">{completedSale.receiptNumber}</span>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment Method:</span>
                <span className="font-medium">{completedSale.method}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-sm font-bold">
                <span>Amount Paid:</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  LKR {completedSale.paidAmount}
                </span>
              </div>
              {Number(completedSale.changeAmount) > 0 ? (
                <div className="flex justify-between text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <span>Change Given:</span>
                  <span className="font-mono">LKR {completedSale.changeAmount}</span>
                </div>
              ) : null}
            </div>

            <DialogFooter className="flex flex-col sm:flex-row gap-2">
              {completedSale.receiptId ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPrintPreview({
                      path: `/clinic/payments/${completedSale.receiptId}/receipt`,
                      title: `Receipt ${completedSale.receiptNumber ?? ''}`.trim(),
                    })
                  }
                  className="gap-1.5"
                >
                  <Printer className="size-3.5" />
                  Print Receipt
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setPrintPreview({
                    path: `/clinic/invoices/${completedSale.invoiceId}/print`,
                    title: `Invoice ${completedSale.invoiceNumber}`,
                  })
                }
                className="gap-1.5"
              >
                <FileText className="size-3.5" />
                Print bill
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleNextPatient}
                className="bg-primary text-primary-foreground font-semibold text-white hover:text-white"
              >
                Next Patient
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      <PrintDocumentDialog
        open={!!printPreview}
        onOpenChange={(open) => {
          if (!open) setPrintPreview(null);
        }}
        path={printPreview?.path ?? null}
        title={printPreview?.title ?? 'Print preview'}
        description="Preview this bill on this page, then print or save it as a PDF."
      />
    </div>
  );
}
