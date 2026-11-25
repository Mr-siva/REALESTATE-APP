import { z } from 'zod';

// ---------- Enums ----------
export const PROPERTY_TYPES = ['APARTMENT', 'VILLA', 'PENTHOUSE', 'PLOT', 'COMMERCIAL'] as const;
export const PROPERTY_STATUSES = ['NEW_LAUNCH', 'UNDER_CONSTRUCTION', 'READY_TO_MOVE', 'SOLD_OUT'] as const;
export const ENQUIRY_STAGES = ['NEW', 'CONTACTED', 'SITE_VISIT', 'NEGOTIATION', 'CLOSED'] as const;
export const VISIT_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const;
export const JOB_DEPARTMENTS = ['ARCHITECTURE_DESIGN', 'PROJECT_MANAGEMENT', 'ADVISORY_SALES', 'CORPORATE'] as const;
export const APPLICATION_STATUSES = ['RECEIVED', 'SCREENING', 'INTERVIEW', 'OFFER', 'REJECTED'] as const;
export const AI_QUERY_NAMES = [
  'logins_by_date',
  'signups_by_date',
  'top_properties',
  'pending_visits',
  'enquiry_pipeline',
  'open_jobs',
  'kpi_summary',
] as const;

export const propertyTypeSchema = z.enum(PROPERTY_TYPES);
export const propertyStatusSchema = z.enum(PROPERTY_STATUSES);
export const enquiryStageSchema = z.enum(ENQUIRY_STAGES);
export const visitStatusSchema = z.enum(VISIT_STATUSES);
export const jobDepartmentSchema = z.enum(JOB_DEPARTMENTS);
export const applicationStatusSchema = z.enum(APPLICATION_STATUSES);

// ---------- Primitives ----------
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{10,13}$/, 'Enter a valid mobile number');
export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email');
export const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const idSchema = z.string().min(1).max(64);

// ---------- Auth ----------
export const otpChannelSchema = z.enum(['phone', 'email']);

export const otpRequestSchema = z
  .object({ channel: otpChannelSchema, target: z.string().trim().min(3).max(120) })
  .superRefine((v, ctx) => {
    const ok = v.channel === 'phone' ? phoneSchema.safeParse(v.target).success : emailSchema.safeParse(v.target).success;
    if (!ok) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['target'], message: `Invalid ${v.channel}` });
  });

export const otpVerifySchema = z.object({
  channel: otpChannelSchema,
  target: z.string().trim().min(3).max(120),
  code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits'),
  // Only needed when the account does not exist yet (sign-up)
  name: z.string().trim().min(2).max(80).optional(),
  city: z.string().trim().max(60).optional(),
  consentPrivacy: z.boolean().optional(),
  consentWhatsapp: z.boolean().optional(),
});

export const refreshSchema = z.object({ refreshToken: z.string().min(10) });

// ---------- Properties ----------
const numberFromQuery = z.coerce.number().int().nonnegative();

export const propertyFilterSchema = z.object({
  location: z.string().trim().max(60).optional(),
  type: propertyTypeSchema.optional(),
  status: propertyStatusSchema.optional(),
  minBudgetLakh: numberFromQuery.optional(),
  maxBudgetLakh: numberFromQuery.optional(),
  minSize: numberFromQuery.optional(),
  maxSize: numberFromQuery.optional(),
  bhk: z.coerce.number().int().min(1).max(10).optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});

export const propertyInputSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    type: propertyTypeSchema,
    status: propertyStatusSchema,
    priceMinLakh: z.number().int().positive(),
    priceMaxLakh: z.number().int().positive(),
    reraNumber: z.string().trim().min(5).max(40),
    location: z.string().trim().min(2).max(80),
    address: z.string().trim().min(5).max(250),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    sizeMinSqft: z.number().int().positive(),
    sizeMaxSqft: z.number().int().positive(),
    bhk: z.number().int().min(0).max(10),
    bathrooms: z.number().int().min(0).max(12),
    floor: z.string().trim().max(40).optional().default(''),
    facing: z.string().trim().max(40).optional().default(''),
    parking: z.number().int().min(0).max(10),
    amenities: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
    description: z.string().trim().min(10).max(5000),
    imageUrls: z.array(z.string().url().max(1000)).max(20).default([]),
    published: z.boolean().default(false),
    featured: z.boolean().default(false),
  })
  .refine((v) => v.priceMaxLakh >= v.priceMinLakh, { path: ['priceMaxLakh'], message: 'Max price must be ≥ min price' })
  .refine((v) => v.sizeMaxSqft >= v.sizeMinSqft, { path: ['sizeMaxSqft'], message: 'Max size must be ≥ min size' });

export const publishToggleSchema = z.object({ published: z.boolean() });

// ---------- Enquiries / visits / contact ----------
export const enquirySchema = z.object({
  propertyId: idSchema,
  message: z.string().trim().min(5).max(2000),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  email: emailSchema.optional().or(z.literal('')),
  message: z.string().trim().min(5).max(2000),
  consentContact: z.literal(true, { errorMap: () => ({ message: 'Consent is required' }) }),
});

export const siteVisitSchema = z.object({
  propertyId: idSchema,
  date: dateOnlySchema,
  timeSlot: z.enum(['10:00', '11:30', '13:00', '15:00', '16:30']),
  chauffeur: z.boolean().default(false),
  notes: z.string().trim().max(500).optional(),
});

export const enquiryStageUpdateSchema = z.object({ stage: enquiryStageSchema, assignedTo: z.string().trim().max(80).optional() });
export const visitStatusUpdateSchema = z.object({ status: visitStatusSchema });

// ---------- Careers ----------
export const jobInputSchema = z.object({
  title: z.string().trim().min(3).max(120),
  department: jobDepartmentSchema,
  location: z.string().trim().min(2).max(60),
  employmentType: z.string().trim().min(2).max(40).default('Full-time'),
  experience: z.string().trim().min(1).max(40),
  description: z.string().trim().min(10).max(5000),
  requirements: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
});

export const jobStatusSchema = z.object({ open: z.boolean() });

export const jobApplicationSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: emailSchema,
  phone: phoneSchema,
  portfolioUrl: z.string().trim().url().max(500).optional().or(z.literal('')),
  coverNote: z.string().trim().max(3000).optional(),
});

export const applicationStatusUpdateSchema = z.object({ status: applicationStatusSchema });

// ---------- Admin ----------
export const usersByDateQuerySchema = z.object({ date: dateOnlySchema });
export const aiChatSchema = z.object({ message: z.string().trim().min(1).max(500) });

export type OtpRequest = z.infer<typeof otpRequestSchema>;
export type OtpVerify = z.infer<typeof otpVerifySchema>;
export type PropertyFilter = z.input<typeof propertyFilterSchema>;
export type PropertyInput = z.input<typeof propertyInputSchema>;
export type EnquiryInput = z.infer<typeof enquirySchema>;
export type ContactInput = z.input<typeof contactSchema>;
export type SiteVisitInput = z.input<typeof siteVisitSchema>;
export type JobInput = z.input<typeof jobInputSchema>;
export type JobApplicationInput = z.input<typeof jobApplicationSchema>;
export type PropertyType = (typeof PROPERTY_TYPES)[number];
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];
export type EnquiryStage = (typeof ENQUIRY_STAGES)[number];
export type VisitStatus = (typeof VISIT_STATUSES)[number];
export type JobDepartment = (typeof JOB_DEPARTMENTS)[number];
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type AiQueryName = (typeof AI_QUERY_NAMES)[number];
