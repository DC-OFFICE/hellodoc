import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { api, ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';
import { SUPPLIER_PAYMENT_METHODS, type SupplierBill } from '../types';

const paymentSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  paymentMethod: z.string().min(1, 'Payment method is required'),
  referenceNo: z.string().trim().max(100),
  grnId: z.string(),
});

type PaymentFormValues = z.infer<typeof paymentSchema>;

type RecordSupplierPaymentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplierId: string;
  bills: SupplierBill[];
  onSuccess: () => void;
};

export function RecordSupplierPaymentDialog({
  open,
  onOpenChange,
  supplierId,
  bills,
  onSuccess,
}: RecordSupplierPaymentDialogProps) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema) as never,
    defaultValues: {
      amount: 0,
      paymentMethod: 'CASH',
      referenceNo: '',
      grnId: 'NONE',
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        amount: 0,
        paymentMethod: 'CASH',
        referenceNo: '',
        grnId: 'NONE',
      });
    }
  }, [open, reset]);

  const paymentMethod = watch('paymentMethod');
  const grnId = watch('grnId');

  const onSubmit = async (values: PaymentFormValues) => {
    try {
      await api(`/clinic/inventory/suppliers/${supplierId}/payments`, {
        method: 'POST',
        toast: false,
        json: {
          amount: values.amount,
          paymentMethod: values.paymentMethod,
          referenceNo: values.referenceNo || undefined,
          grnId: values.grnId !== 'NONE' ? values.grnId : undefined,
        },
      });
      notify.success('Supplier payment recorded');
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Failed to record payment');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record Supplier Payment</DialogTitle>
          <DialogDescription>Log a payment made to this supplier.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pay-amount">
              Amount (LKR) <span className="text-destructive">*</span>
            </Label>
            <Input
              id="pay-amount"
              type="number"
              step="0.01"
              min="0.01"
              {...register('amount')}
            />
            {errors.amount && <p className="text-xs text-destructive">{errors.amount.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Payment Method</Label>
            <Select
              value={paymentMethod}
              onValueChange={(v) => setValue('paymentMethod', v, { shouldValidate: true })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select method" />
              </SelectTrigger>
              <SelectContent>
                {SUPPLIER_PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Related GRN / Bill (Optional)</Label>
            <Select value={grnId} onValueChange={(v) => setValue('grnId', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select GRN (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">General / No specific GRN</SelectItem>
                {bills.map((bill) => (
                  <SelectItem key={bill.id} value={bill.id}>
                    {bill.grnNumber} — LKR {bill.totalAmount}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-ref">Reference / Receipt No</Label>
            <Input
              id="pay-ref"
              placeholder="e.g. TXN-9941 (optional)"
              {...register('referenceNo')}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Record Payment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
