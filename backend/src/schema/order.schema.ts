import { z } from 'zod';

// Enums
export const OrderStatusEnum = z.enum([
  'intake',
  'extracted',
  'priced',
  'validated',
  'in_workflow',
  'approved',
  'rejected',
]);

export const InputTypeEnum = z.enum(['text', 'email', 'pdf', 'image']);

export const ColorModeEnum = z.enum(['full_color', 'black_white', 'spot_color']);

export const PrintMethodEnum = z.enum(['digital', 'offset']);

export const ValidationStatusEnum = z.enum(['auto_approve', 'needs_review', 'rejected']);

export const SeverityEnum = z.enum(['low', 'medium', 'high']);

// Customer Info Schema
export const CustomerInfoSchema = z.object({
  name: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
});

// Raw Input Schema
export const RawInputSchema = z.object({
  type: InputTypeEnum,
  text: z.string().optional(),
  fileUrl: z.string().optional(),
  fileName: z.string().optional(),
  mimeType: z.string().optional(),
});

// Confidence Scores Schema
export const ConfidenceScoresSchema = z.object({
  quantity: z.number().min(0).max(1),
  paper_type: z.number().min(0).max(1),
  size: z.number().min(0).max(1),
  color_mode: z.number().min(0).max(1),
  finishing: z.number().min(0).max(1),
  delivery_date: z.number().min(0).max(1),
  product_type: z.number().min(0).max(1),
});

// Extracted Specs Schema - This is what the LLM returns
export const ExtractedSpecsSchema = z.object({
  product_type: z.string(),
  quantity: z.number().int().positive().nullable(),
  size: z.string(), // e.g., "A4", "8.5x11", "business_card"
  paper_type: z.string(), // e.g., "glossy", "matte", "cardstock"
  color_mode: ColorModeEnum,
  finishing: z.array(z.string()), // e.g., ["lamination", "binding"]
  delivery_date: z.string().nullable(), // ISO date string
  artwork_resolution_dpi: z.number().int().nullable(),
  confidence: ConfidenceScoresSchema,
});

// Pricing Breakdown Schema
export const PricingBreakdownSchema = z.object({
  materialCost: z.number(),
  printMethod: PrintMethodEnum,
  setupCost: z.number(),
  finishingCost: z.number(),
  margin: z.number(),
  rushMultiplier: z.number(),
  totalPrice: z.number(),
  breakdown: z.object({
    basePrice: z.number(),
    priceWithMargin: z.number(),
    finalPrice: z.number(),
  }),
  calculatedAt: z.date(),
});

// Validation Issue Schema
export const ValidationIssueSchema = z.object({
  type: z.string(),
  field: z.string().optional(),
  message: z.string(),
  severity: SeverityEnum,
  suggestedAction: z.string().optional(),
});

// Validation Result Schema
export const ValidationResultSchema = z.object({
  status: ValidationStatusEnum,
  issues: z.array(ValidationIssueSchema),
  validatedAt: z.date(),
});

// Workflow State Schema
export const WorkflowStateSchema = z.object({
  workflowType: z.string(),
  n8nExecutionId: z.string().optional(),
  currentStep: z.string(),
  stateData: z.record(z.any()),
  updatedAt: z.date(),
});

// Audit Log Schema
export const AuditLogSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  eventType: z.string(),
  actor: z.string(),
  payload: z.record(z.any()),
  timestamp: z.date(),
});

// Complete Normalized Order Schema
export const NormalizedOrderSchema = z.object({
  id: z.string().uuid(),
  status: OrderStatusEnum,
  rawInput: RawInputSchema,
  customerInfo: CustomerInfoSchema.optional(),
  extractedSpecs: ExtractedSpecsSchema.optional(),
  pricingBreakdown: PricingBreakdownSchema.optional(),
  validationResult: ValidationResultSchema.optional(),
  workflowState: WorkflowStateSchema.optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// TypeScript Types (exported for use throughout the application)
export type OrderStatus = z.infer<typeof OrderStatusEnum>;
export type InputType = z.infer<typeof InputTypeEnum>;
export type ColorMode = z.infer<typeof ColorModeEnum>;
export type PrintMethod = z.infer<typeof PrintMethodEnum>;
export type ValidationStatus = z.infer<typeof ValidationStatusEnum>;
export type Severity = z.infer<typeof SeverityEnum>;
export type RawInput = z.infer<typeof RawInputSchema>;
export type CustomerInfo = z.infer<typeof CustomerInfoSchema>;
export type ConfidenceScores = z.infer<typeof ConfidenceScoresSchema>;
export type ExtractedSpecs = z.infer<typeof ExtractedSpecsSchema>;
export type PricingBreakdown = z.infer<typeof PricingBreakdownSchema>;
export type ValidationIssue = z.infer<typeof ValidationIssueSchema>;
export type ValidationResult = z.infer<typeof ValidationResultSchema>;
export type WorkflowState = z.infer<typeof WorkflowStateSchema>;
export type AuditLog = z.infer<typeof AuditLogSchema>;
export type NormalizedOrder = z.infer<typeof NormalizedOrderSchema>;

// API Request Schemas
export const OrderIntakeRequestSchema = z.object({
  type: InputTypeEnum,
  content: z.string().optional(),
  customerName: z.string().optional(),
  customerEmail: z.string().email().optional(),
  customerPhone: z.string().optional(),
  // file will be handled separately via multer
});

export const OrderEstimateRequestSchema = z.object({
  orderId: z.string().uuid().optional(),
  specs: ExtractedSpecsSchema.optional(),
}).refine(data => data.orderId || data.specs, {
  message: 'Either orderId or specs must be provided',
});

export const OrderApproveRequestSchema = z.object({
  approver: z.string(),
  notes: z.string().optional(),
});

export const OrderRejectRequestSchema = z.object({
  reason: z.string(),
  rejectedBy: z.string(),
});

export type OrderIntakeRequest = z.infer<typeof OrderIntakeRequestSchema>;
export type OrderEstimateRequest = z.infer<typeof OrderEstimateRequestSchema>;
export type OrderApproveRequest = z.infer<typeof OrderApproveRequestSchema>;
export type OrderRejectRequest = z.infer<typeof OrderRejectRequestSchema>;

