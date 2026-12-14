import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class ListInventoryQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;
}

export class CreateSupplierDto {
  @IsString()
  @IsNotEmpty({ message: 'Supplier name is required' })
  @Matches(/^[A-Za-z\s]+$/, {
    message: 'Supplier name can only contain letters and spaces',
  })
  @MaxLength(200)
  name!: string;

  @IsString()
  @IsNotEmpty({ message: 'Mobile number is required' })
  @Matches(/^\d{10}$/, {
    message: 'Mobile number must be exactly 10 digits',
  })
  mobileNumber!: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(200)
  email?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(500)
  physicalAddress?: string;
}

export class UpdateSupplierDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Supplier name cannot be empty' })
  @Matches(/^[A-Za-z\s]+$/, {
    message: 'Supplier name can only contain letters and spaces',
  })
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Mobile number cannot be empty' })
  @Matches(/^\d{10}$/, {
    message: 'Mobile number must be exactly 10 digits',
  })
  mobileNumber?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? '' : value))
  @IsString()
  @MaxLength(200)
  email?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? '' : value))
  @IsString()
  @MaxLength(500)
  physicalAddress?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class RecordSupplierPaymentDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID()
  grnId?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Payment amount must be greater than 0' })
  amount!: number;

  @IsString()
  @IsNotEmpty({ message: 'Payment method is required' })
  @MaxLength(50)
  paymentMethod!: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(100)
  referenceNo?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsISO8601()
  paidAt?: string;
}

export class CreateBrandDto {
  @IsString()
  @IsNotEmpty({ message: 'Brand name is required' })
  @MaxLength(120)
  name!: string;
}

export class CreateStockItemDto {
  @IsUUID('4', { message: 'Select a valid brand' })
  brandId!: string;

  @IsString()
  @IsNotEmpty({ message: 'Item name is required' })
  @MaxLength(200)
  name!: string;

  @IsString()
  @IsNotEmpty({ message: 'Measurement type is required' })
  @MaxLength(50)
  measurementType!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Buying price cannot be negative' })
  buyingPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Selling price cannot be negative' })
  sellingPrice!: number;
}

export class UpdateStockItemDto {
  @IsOptional()
  @IsUUID('4', { message: 'Select a valid brand' })
  brandId?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  measurementType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  buyingPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  sellingPrice?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class CreateGrnItemDto {
  @IsUUID('4', { message: 'Select a valid stock item' })
  stockItemId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Quantity must be greater than 0' })
  quantity!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Buying price cannot be negative' })
  buyingPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Selling price cannot be negative' })
  sellingPrice!: number;
}

export class CreateGrnPaymentDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Payment amount must be greater than 0' })
  amount!: number;

  @IsIn(['CASH', 'CARD_EXTERNAL', 'BANK_TRANSFER'], {
    message: 'Payment method must be CASH, CARD_EXTERNAL, or BANK_TRANSFER',
  })
  paymentMethod!: 'CASH' | 'CARD_EXTERNAL' | 'BANK_TRANSFER';

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(100)
  referenceNo?: string;
}

export class CreateGrnDto {
  @IsUUID('4', { message: 'Select a valid supplier' })
  supplierId!: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsISO8601()
  grnDate?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Add at least one stock item to the GRN' })
  @ValidateNested({ each: true })
  @Type(() => CreateGrnItemDto)
  items!: CreateGrnItemDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateGrnPaymentDto)
  payment?: CreateGrnPaymentDto;
}

export class ListStockLedgerQueryDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('4')
  stockItemId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(['GRN', 'SELL'])
  inOutType?: 'GRN' | 'SELL';

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsISO8601()
  from?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsISO8601()
  to?: string;
}
