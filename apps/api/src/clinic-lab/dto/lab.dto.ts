import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export const LAB_ADDITIONAL_COST_TYPES = [
  'MACHINE_USAGE',
  'SAMPLE_HANDLING',
  'REAGENT_BUFFER',
  'ELECTRICITY_MISC',
  'OTHER',
] as const;
export type LabAdditionalCostType = (typeof LAB_ADDITIONAL_COST_TYPES)[number];

export class ListLabServicesQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;
}

export class LabServiceItemInputDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('4', { message: 'Select a valid lab consumable item' })
  stockItemId?: string | null;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(160)
  templateItemName?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(30)
  measurementType?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Quantity must be greater than 0' })
  quantity!: number;
}

export class LabServiceAdditionalCostInputDto {
  @IsIn(LAB_ADDITIONAL_COST_TYPES, {
    message: 'Select a valid additional cost type',
  })
  costType!: LabAdditionalCostType;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(150)
  label?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Cost amount cannot be negative' })
  amount!: number;
}

export class CreateLabServiceDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(40)
  serviceCode?: string;

  @IsString()
  @IsNotEmpty({ message: 'Test name is required' })
  @MaxLength(200)
  name!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Selling price cannot be negative' })
  sellingPrice!: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LabServiceItemInputDto)
  items?: LabServiceItemInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LabServiceAdditionalCostInputDto)
  additionalCosts?: LabServiceAdditionalCostInputDto[];
}

export class UpdateLabServiceDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(40)
  serviceCode?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Test name cannot be empty' })
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Selling price cannot be negative' })
  sellingPrice?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LabServiceItemInputDto)
  items?: LabServiceItemInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LabServiceAdditionalCostInputDto)
  additionalCosts?: LabServiceAdditionalCostInputDto[];
}

export class EncounterLabRequestItemDto {
  @IsUUID('4', { message: 'Select a valid lab service' })
  labServiceId!: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class SetEncounterLabRequestsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EncounterLabRequestItemDto)
  requests!: EncounterLabRequestItemDto[];
}

export const LAB_ORDER_STATUSES = ['PENDING', 'COMPLETED'] as const;
export type LabOrderStatus = (typeof LAB_ORDER_STATUSES)[number];

export class ListLabOrdersQueryDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID()
  patientId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(LAB_ORDER_STATUSES, { message: 'Status must be PENDING or COMPLETED' })
  status?: LabOrderStatus;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsISO8601()
  from?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsISO8601()
  to?: string;
}

export class SaveLabOrderResultDto {
  @IsString()
  @IsNotEmpty({ message: 'Result summary is required' })
  @MaxLength(1000)
  resultSummary!: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(2000)
  resultNotes?: string;
}

export const LAB_EXPENSE_TYPES = [
  'EQUIPMENT_MAINTENANCE',
  'BULK_REAGENTS',
  'STAFF_SALARY',
  'WASTE_DISPOSAL',
  'UTILITIES_OTHER',
] as const;
export type LabExpenseType = (typeof LAB_EXPENSE_TYPES)[number];

export const LAB_EXPENSE_PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'CARD'] as const;
export type LabExpensePaymentMethod = (typeof LAB_EXPENSE_PAYMENT_METHODS)[number];

export const LAB_EXPENSE_PAYMENT_STATUSES = ['PAID', 'PENDING'] as const;
export type LabExpensePaymentStatus = (typeof LAB_EXPENSE_PAYMENT_STATUSES)[number];

export class ListLabExpensesQueryDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(LAB_EXPENSE_TYPES, { message: 'Invalid expense type' })
  expenseType?: LabExpenseType;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(LAB_EXPENSE_PAYMENT_STATUSES, { message: 'Status must be PAID or PENDING' })
  paymentStatus?: LabExpensePaymentStatus;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsISO8601()
  from?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsISO8601()
  to?: string;
}

export class CreateLabExpenseDto {
  @IsISO8601({}, { message: 'Valid expense date is required' })
  expenseDate!: string;

  @IsIn(LAB_EXPENSE_TYPES, { message: 'Select a valid expense type' })
  expenseType!: LabExpenseType;

  @IsString()
  @IsNotEmpty({ message: 'Expense title is required' })
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(150)
  vendorName?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(100)
  invoiceRefNo?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Amount cannot be negative' })
  amount!: number;

  @IsIn(LAB_EXPENSE_PAYMENT_METHODS, { message: 'Select a valid payment method' })
  paymentMethod!: LabExpensePaymentMethod;

  @IsOptional()
  @IsIn(LAB_EXPENSE_PAYMENT_STATUSES, { message: 'Status must be PAID or PENDING' })
  paymentStatus?: LabExpensePaymentStatus;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('4')
  accountId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateLabExpenseDto {
  @IsOptional()
  @IsISO8601()
  expenseDate?: string;

  @IsOptional()
  @IsIn(LAB_EXPENSE_TYPES)
  expenseType?: LabExpenseType;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(150)
  vendorName?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(100)
  invoiceRefNo?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsIn(LAB_EXPENSE_PAYMENT_METHODS)
  paymentMethod?: LabExpensePaymentMethod;

  @IsOptional()
  @IsIn(LAB_EXPENSE_PAYMENT_STATUSES)
  paymentStatus?: LabExpensePaymentStatus;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('4')
  accountId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class MarkLabExpensePaidDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('4')
  accountId?: string;

  @IsOptional()
  @IsIn(LAB_EXPENSE_PAYMENT_METHODS)
  paymentMethod?: LabExpensePaymentMethod;
}

export class LabPnlQueryDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsISO8601()
  from?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsISO8601()
  to?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeStaffSalary?: boolean;
}
