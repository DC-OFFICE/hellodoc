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
import { SearchableSelect } from './searchable-select';
import { api, ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';
import {
  LAB_CONSUMABLE_MEASUREMENT_TYPES,
  MEDICINE_MEASUREMENT_TYPES,
  STOCK_ITEM_CATEGORIES,
  type StockBrand,
  type StockItem,
  type StockItemCategory,
} from '../types';

const stockItemSchema = z.object({
  brandId: z.string().uuid('Select a brand'),
  category: z.enum(['MEDICINE', 'LAB_CONSUMABLE']),
  name: z.string().trim().min(1, 'Item name is required').max(200),
  measurementType: z.string().min(1, 'Measurement type is required'),
  buyingPrice: z.coerce.number().min(0, 'Buying price cannot be negative'),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative'),
  reorderLevel: z.coerce.number().min(0, 'Reorder level cannot be negative').optional().default(0),
});

type StockItemFormValues = z.infer<typeof stockItemSchema>;

type AddStockItemDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brands: StockBrand[];
  item?: StockItem | null;
  onOpenAddBrand: () => void;
  onSuccess: (item: StockItem) => void;
};

export function AddStockItemDialog({
  open,
  onOpenChange,
  brands,
  item,
  onOpenAddBrand,
  onSuccess,
}: AddStockItemDialogProps) {
  const isEdit = Boolean(item);
  const availableBrands = brands.filter((b) => b.active || b.id === item?.brandId);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<StockItemFormValues>({
    resolver: zodResolver(stockItemSchema) as never,
    defaultValues: {
      brandId: '',
      category: 'MEDICINE',
      name: '',
      measurementType: 'Tablets',
      buyingPrice: 0,
      sellingPrice: 0,
      reorderLevel: 0,
    },
  });

  useEffect(() => {
    if (open) {
      if (item) {
        reset({
          brandId: item.brandId,
          category: item.category ?? 'MEDICINE',
          name: item.name,
          measurementType: item.measurementType,
          buyingPrice: Number(item.buyingPrice),
          sellingPrice: Number(item.sellingPrice),
          reorderLevel: Number(item.reorderLevel ?? 0),
        });
      } else {
        reset({
          brandId: availableBrands[0]?.id ?? '',
          category: 'MEDICINE',
          name: '',
          measurementType: 'Tablets',
          buyingPrice: 0,
          sellingPrice: 0,
          reorderLevel: 0,
        });
      }
    }
  }, [open, item, brands, reset]);

  const brandId = watch('brandId');
  const category = watch('category');
  const measurementType = watch('measurementType');

  const categoryMeasurementTypes: readonly string[] =
    category === 'LAB_CONSUMABLE'
      ? LAB_CONSUMABLE_MEASUREMENT_TYPES
      : MEDICINE_MEASUREMENT_TYPES;
  const measurementOptions =
    measurementType && !categoryMeasurementTypes.includes(measurementType)
      ? [measurementType, ...categoryMeasurementTypes]
      : categoryMeasurementTypes;

  const onSubmit = async (values: StockItemFormValues) => {
    try {
      const saved = isEdit && item
        ? await api<StockItem>(`/clinic/inventory/stock-items/${item.id}`, {
            method: 'PATCH',
            toast: false,
            json: values,
          })
        : await api<StockItem>('/clinic/inventory/stock-items', {
            method: 'POST',
            toast: false,
            json: values,
          });
      notify.success(
        isEdit
          ? 'Stock item updated'
          : 'Stock item registered (initial stock: 0)',
      );
      onSuccess(saved);
      onOpenChange(false);
    } catch (err) {
      notify.error(
        err instanceof ApiError
          ? err.message
          : isEdit
            ? 'Failed to update stock item'
            : 'Failed to register stock item',
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Stock Item' : 'Add Stock Item'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update item details, buying price, or selling price.'
              : 'Register a new medicine or consumable. Initial stock amount starts at 0 until a GRN is created.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>
                Brand <span className="text-destructive">*</span>
              </Label>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                onClick={onOpenAddBrand}
              >
                + New Brand
              </Button>
            </div>
            <SearchableSelect
              value={brandId}
              onValueChange={(v) => setValue('brandId', v, { shouldValidate: true })}
              options={availableBrands.map((b) => ({
                value: b.id,
                label: b.active ? b.name : `${b.name} (Inactive)`,
              }))}
              placeholder={availableBrands.length ? 'Select brand' : 'No active brands yet'}
              searchPlaceholder="Search brand..."
            />
            {errors.brandId && (
              <p className="text-xs text-destructive">{errors.brandId.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>
              Item Category <span className="text-destructive">*</span>
            </Label>
            <Select
              value={category}
              onValueChange={(v) => {
                const nextCategory = v as StockItemCategory;
                setValue('category', nextCategory, { shouldValidate: true });
                const nextList: readonly string[] =
                  nextCategory === 'LAB_CONSUMABLE'
                    ? LAB_CONSUMABLE_MEASUREMENT_TYPES
                    : MEDICINE_MEASUREMENT_TYPES;
                if (!nextList.includes(measurementType)) {
                  setValue('measurementType', nextList[0], { shouldValidate: true });
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select item category" />
              </SelectTrigger>
              <SelectContent>
                {STOCK_ITEM_CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.category && (
              <p className="text-xs text-destructive">{errors.category.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-name">
              Item Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="item-name"
              placeholder="e.g. Paracetamol 500mg"
              {...register('name')}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>
              Measurement Type <span className="text-destructive">*</span>
            </Label>
            <Select
              value={measurementType}
              onValueChange={(v) => setValue('measurementType', v, { shouldValidate: true })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select measurement type" />
              </SelectTrigger>
              <SelectContent>
                {measurementOptions.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.measurementType && (
              <p className="text-xs text-destructive">{errors.measurementType.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="buying-price">Buying Price (LKR)</Label>
              <Input
                id="buying-price"
                type="number"
                step="0.01"
                min="0"
                {...register('buyingPrice')}
              />
              {errors.buyingPrice && (
                <p className="text-xs text-destructive">{errors.buyingPrice.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="selling-price">Selling Price (LKR)</Label>
              <Input
                id="selling-price"
                type="number"
                step="0.01"
                min="0"
                {...register('sellingPrice')}
              />
              {errors.sellingPrice && (
                <p className="text-xs text-destructive">{errors.sellingPrice.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reorder-level">Reorder Level (Low Stock Alert)</Label>
            <Input
              id="reorder-level"
              type="number"
              step="1"
              min="0"
              placeholder="e.g. 50"
              {...register('reorderLevel')}
            />
            <p className="text-[11px] text-muted-foreground">
              Alert when sellable stock drops to or below this amount. Set 0 to disable.
            </p>
            {errors.reorderLevel && (
              <p className="text-xs text-destructive">{errors.reorderLevel.message}</p>
            )}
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
            <Button type="submit" disabled={isSubmitting || brands.length === 0}>
              {isSubmitting ? 'Saving...' : isEdit ? 'Update Item' : 'Save Item'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
