import { z } from 'zod';

export const createReceiptSchema = z.object({
  appointmentId: z.string().uuid('Invalid appointment ID'),
  storeId: z.string().uuid('Invalid store ID'),
  customerId: z.string().uuid().optional(),
  customerName: z.string().min(1, 'Customer name required'),
  customerPhone: z.string().optional(),
  staffId: z.string().uuid().optional(),
  staffName: z.string().optional(),
  receiptNumber: z.string().min(1, 'Receipt number required'),
  serviceDescription: z.string().optional(),
  amount: z.number().positive('Amount must be positive'),
  paymentMethod: z.string().optional(),
  rewardsPoints: z.number().int().min(0).optional(),
  notes: z.string().optional(),
});

export const updateReceiptPrintSchema = z.object({
  isPrinted: z.boolean().optional(),
  printedBy: z.string().uuid().optional(),
  isDownloaded: z.boolean().optional(),
});

export const receiptQuerySchema = z.object({
  appointmentId: z.string().uuid().optional(),
  storeId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  staffId: z.string().uuid().optional(),
  limit: z.string().transform(Number).pipe(z.number().int().positive()).optional(),
  offset: z.string().transform(Number).pipe(z.number().int().min(0)).optional(),
});

export type CreateReceiptInput = z.infer<typeof createReceiptSchema>;
export type UpdateReceiptPrintInput = z.infer<typeof updateReceiptPrintSchema>;
export type ReceiptQueryInput = z.infer<typeof receiptQuerySchema>;
