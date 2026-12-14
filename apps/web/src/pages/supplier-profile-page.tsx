import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreditCard,
  FileText,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Plus,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AddSupplierDialog } from '@/features/inventory/components/add-supplier-dialog';
import { GrnDetailDialog } from '@/features/inventory/components/grn-detail-dialog';
import { RecordSupplierPaymentDialog } from '@/features/inventory/components/record-supplier-payment-dialog';
import type { SupplierProfileResponse } from '@/features/inventory/types';
import { api, ApiError } from '@/lib/api';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-LK', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function SupplierProfilePage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [selectedGrnId, setSelectedGrnId] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['inventory-supplier-profile', id],
    enabled: Boolean(id),
    queryFn: () => api<SupplierProfileResponse>(`/clinic/inventory/suppliers/${id}`),
  });

  const totals = useMemo(() => {
    const totalBilled = (data?.bills ?? []).reduce(
      (sum, b) => sum + Number(b.totalAmount || 0),
      0,
    );
    const totalPaid = (data?.payments ?? []).reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0,
    );
    return {
      totalBilled: totalBilled.toFixed(2),
      totalPaid: totalPaid.toFixed(2),
      balance: (totalBilled - totalPaid).toFixed(2),
    };
  }, [data]);

  if (isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading supplier profile...</div>;
  }

  if (error || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {error instanceof ApiError ? error.message : 'Supplier not found'}
        </AlertDescription>
      </Alert>
    );
  }

  const { supplier, payments, purchasedItems, bills } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">{supplier.name}</h1>
            <Badge tone={supplier.active ? 'active' : 'suspended'}>
              {supplier.active ? 'Active' : 'Inactive'}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" />
              {supplier.mobileNumber}
            </span>
            {supplier.email && (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {supplier.email}
              </span>
            )}
            {supplier.physicalAddress && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {supplier.physicalAddress}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit Supplier
          </Button>
          <Button onClick={() => setPaymentOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Record Payment
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total GRN Billed
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold font-mono">
            LKR {totals.totalBilled}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Paid
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold font-mono text-emerald-600">
            LKR {totals.totalPaid}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Outstanding Balance
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold font-mono">
            LKR {totals.balance}
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="payments" className="space-y-4">
        <TabsList>
          <TabsTrigger value="payments" className="gap-1.5">
            <CreditCard className="h-4 w-4" />
            Payment History ({payments.length})
          </TabsTrigger>
          <TabsTrigger value="items" className="gap-1.5">
            <Package className="h-4 w-4" />
            Purchased Stock Items ({purchasedItems.length})
          </TabsTrigger>
          <TabsTrigger value="bills" className="gap-1.5">
            <FileText className="h-4 w-4" />
            Bills / GRN Details ({bills.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="payments">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Reference / GRN</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead className="text-right">Amount (LKR)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                        No payments recorded yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    payments.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>{formatDate(p.paidAt)}</TableCell>
                        <TableCell>
                          {p.referenceNo || p.grnNumber || '—'}
                          {p.grnNumber && p.referenceNo ? ` (${p.grnNumber})` : ''}
                        </TableCell>
                        <TableCell>
                          <Badge tone="info">{p.paymentMethod}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono">{p.amount}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="items">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>GRN No</TableHead>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Brand</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit Buying Price (LKR)</TableHead>
                    <TableHead className="text-right">Line Total (LKR)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchasedItems.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                        No purchased stock items from this supplier yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    purchasedItems.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{formatDate(item.purchasedAt)}</TableCell>
                        <TableCell className="font-mono text-xs">{item.grnNumber}</TableCell>
                        <TableCell className="font-medium">
                          {item.itemName}{' '}
                          <span className="text-xs text-muted-foreground">
                            ({item.measurementType})
                          </span>
                        </TableCell>
                        <TableCell>{item.brandName}</TableCell>
                        <TableCell className="text-right">{item.quantity}</TableCell>
                        <TableCell className="text-right font-mono">{item.buyingPrice}</TableCell>
                        <TableCell className="text-right font-mono">{item.lineTotal}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bills">
          <Card>
            <CardContent className="pt-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>GRN No</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Total Amount (LKR)</TableHead>
                    <TableHead className="text-right">Items Count</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bills.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                        No GRN bills from this supplier yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    bills.map((bill) => (
                      <TableRow
                        key={bill.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => setSelectedGrnId(bill.id)}
                      >
                        <TableCell className="font-mono font-medium">{bill.grnNumber}</TableCell>
                        <TableCell>{formatDate(bill.createdAt)}</TableCell>
                        <TableCell className="text-right font-mono font-medium">
                          {bill.totalAmount}
                        </TableCell>
                        <TableCell className="text-right">{bill.itemsCount}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <RecordSupplierPaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        supplierId={supplier.id}
        bills={bills}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ['inventory-supplier-profile', id] });
          void queryClient.invalidateQueries({ queryKey: ['inventory-suppliers'] });
        }}
      />

      <AddSupplierDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        supplier={supplier}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ['inventory-supplier-profile', id] });
          void queryClient.invalidateQueries({ queryKey: ['inventory-suppliers'] });
        }}
      />

      <GrnDetailDialog
        grnId={selectedGrnId}
        onOpenChange={(open) => {
          if (!open) setSelectedGrnId(null);
        }}
      />
    </div>
  );
}
