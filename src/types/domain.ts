import { z } from "zod";

export const ITEM_CATEGORIES = [
  "ID Card",
  "Mobile Phone",
  "Laptop",
  "Charger",
  "Earphones",
  "Wallet",
  "Keys",
  "Water Bottle",
  "Bag",
  "Books",
  "Documents",
  "Watch",
  "Other",
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const COMPLAINT_STATUSES = [
  "Complaint Submitted",
  "AI Analysis Completed",
  "Searching for Match",
  "Potential Match Found",
  "Ownership Proof Required",
  "Verification Pending",
  "Claim Approved",
  "Ready for Collection",
  "Successfully Returned",
  "Complaint Closed",
  "Claim Rejected",
  "Additional Evidence Required",
  "Complaint Cancelled",
] as const;

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const FOUND_ITEM_STATUSES = [
  "Available for Claim",
  "Potential Match Found",
  "Verification Pending",
  "Claim Approved",
  "Ready for Collection",
  "Successfully Returned",
  "Archived",
] as const;

export type FoundItemStatus = (typeof FOUND_ITEM_STATUSES)[number];

export const ITEM_CONDITIONS = ["Excellent", "Good", "Fair", "Damaged"] as const;
export type ItemCondition = (typeof ITEM_CONDITIONS)[number];

export type UserRole = "student" | "admin" | "security";

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  registrationNumber?: string;
  phone?: string;
  photoURL?: string;
  role: UserRole;
  department?: string;
  fcmTokens?: string[];
  isDemoAccount?: boolean;
  disabled?: boolean;
  createdAt: string;
  updatedAt: string;
}

export const ItemCharacteristicsSchema = z.object({
  category: z.string(),
  brand: z.string().nullable().optional(),
  colour: z.string(),
  shape: z.string().nullable().optional(),
  visibleModel: z.string().nullable().optional(),
  logos: z.array(z.string()).default([]),
  patterns: z.array(z.string()).default([]),
  scratches: z.array(z.string()).default([]),
  stickers: z.array(z.string()).default([]),
  distinctiveFeatures: z.array(z.string()).default([]),
  visibleIdMarks: z.array(z.string()).default([]),
  summary: z.string(),
  confidenceNote: z.string().optional(),
});

export type ItemCharacteristics = z.infer<typeof ItemCharacteristicsSchema>;

export const MatchAssessmentSchema = z.object({
  category: z.string(),
  brand: z.string().nullable().optional(),
  colour: z.string(),
  similarityScore: z.number().min(0).max(100),
  assessment: z.enum([
    "STRONG_POTENTIAL_MATCH",
    "POSSIBLE_MATCH",
    "WEAK_MATCH",
    "UNCERTAIN",
  ]),
  matchingFeatures: z.array(z.string()),
  mismatchingFeatures: z.array(z.string()),
  uncertainFeatures: z.array(z.string()),
  reason: z.string(),
  requiresHumanVerification: z.literal(true).default(true),
});

export type MatchAssessment = z.infer<typeof MatchAssessmentSchema>;

export interface TimelineEvent {
  status: ComplaintStatus;
  timestamp: string;
  note: string;
  actorRole?: UserRole | "system";
}

export interface LostReport {
  id: string;
  complaintId: string;
  reporterUid: string;
  reporterName: string;
  reporterRegNo?: string;
  itemName: string;
  category: ItemCategory;
  brand: string;
  colour: string;
  model?: string;
  uniqueIdentificationMarks: string;
  description: string;
  lastSeenLocation: string;
  academicBlock: string;
  roomNumber?: string;
  lostDateTime: string;
  additionalInfo?: string;
  photoUrls: string[];
  aiConsentGiven: boolean;
  aiCharacteristics?: ItemCharacteristics | null;
  status: ComplaintStatus;
  timeline: TimelineEvent[];
  matchedFoundItemIds?: string[];
  linkedClaimId?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FoundItem {
  id: string;
  finderUid: string;
  itemName: string;
  category: ItemCategory;
  brand: string;
  colour: string;
  model?: string;
  condition: ItemCondition;
  foundLocation: string;
  academicBlock: string;
  foundDateTime: string;
  description: string;
  intendedDepositLocation: string;
  depositConfirmed: boolean;
  depositedAtPointId?: string;
  depositedBySecurityUid?: string;
  depositedAt?: string;
  photoUrls: string[];
  aiConsentGiven: boolean;
  aiCharacteristics?: ItemCharacteristics | null;
  status: FoundItemStatus;
  matchedLostReportIds?: string[];
  activeClaimId?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AIMatchRecord {
  id: string;
  lostReportId: string;
  lostComplaintId: string;
  lostReporterUid: string;
  foundItemId: string;
  foundFinderUid: string;
  similarityScore: number;
  assessment: "STRONG_POTENTIAL_MATCH" | "POSSIBLE_MATCH" | "WEAK_MATCH" | "UNCERTAIN";
  matchMode: "IMAGE_TO_IMAGE" | "TEXT_TO_IMAGE" | "TEXT_TO_TEXT";
  requiresAdditionalVerification: boolean;
  matchingFeatures: string[];
  mismatchingFeatures: string[];
  uncertainFeatures: string[];
  reason: string;
  requiresHumanVerification: boolean;
  status: "DETECTED" | "UNDER_REVIEW" | "CLAIM_SUBMITTED" | "DISMISSED" | "RESOLVED";
  triggeredBy: "lost_submission" | "found_submission" | "manual_recheck";
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OwnershipEvidence {
  serialNumber?: string;
  uniqueMarks?: string;
  accessories?: string;
  hiddenCharacteristics?: string;
  explanation: string;
  receiptUrl?: string;
  olderPhotoUrls?: string[];
}

export interface OwnershipClaim {
  id: string;
  claimantUid: string;
  claimantName: string;
  claimantRegNo?: string;
  foundItemId: string;
  lostReportId?: string;
  aiMatchId?: string;
  evidence: OwnershipEvidence;
  aiEvidenceAssist?: {
    consistencyScore: number;
    summary: string;
    keyChecks: string[];
  } | null;
  status:
    | "PENDING"
    | "ADDITIONAL_EVIDENCE_REQUIRED"
    | "APPROVED"
    | "REJECTED"
    | "COMPLETED";
  adminDecisionReason?: string;
  reviewedByUid?: string;
  reviewedAt?: string;
  assignedCollectionPointId?: string;
  assignedCollectionPointName?: string;
  tokenExpiresAt?: string;
  tokenUsed: boolean;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  type:
    | "AI_MATCH"
    | "VERIFICATION_REQUIRED"
    | "CLAIM_APPROVED"
    | "CLAIM_REJECTED"
    | "ITEM_RETURNED"
    | "SYSTEM";
  relatedComplaintId?: string;
  relatedLostReportId?: string;
  relatedFoundItemId?: string;
  relatedClaimId?: string;
  eventKey: string;
  actionUrl: string;
  actionLabel: string;
  read: boolean;
  createdAt: string;
}

export interface CollectionPoint {
  id: string;
  name: string;
  building: string;
  roomOrCounter: string;
  instructions: string;
  timings: string;
  isActive: boolean;
  isOfficialVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HandoverRecord {
  id: string;
  claimId: string;
  foundItemId: string;
  lostReportId?: string;
  claimantUid: string;
  claimantName?: string;
  securityStaffUid: string;
  securityStaffName: string;
  collectionPointId: string;
  collectionPointName: string;
  verificationMethod: "OTP" | "QR_TOKEN";
  idProofVerified: boolean;
  handoverNotes?: string;
  handedOverAt: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorRole: UserRole | "system";
  action: string;
  targetCollection: string;
  targetId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface SystemSettings {
  strongMatchMin: number;
  possibleMatchMin: number;
  maxCandidatesPerRun: number;
  geminiEnabled: boolean;
  updatedAt?: string;
}

const ImageUrlOrDataSchema = z
  .string()
  .refine(
    (v) => v.startsWith("https://") || v.startsWith("http://") || v.startsWith("data:image/"),
    "Must be a valid image URL or data URI."
  );

export const CreateLostReportInputSchema = z.object({
  itemName: z.string().min(2).max(120),
  category: z.enum(ITEM_CATEGORIES),
  brand: z.string().max(80).default("Unknown"),
  colour: z.string().min(1).max(60),
  model: z.string().max(80).optional().default(""),
  uniqueIdentificationMarks: z.string().min(3).max(500),
  description: z.string().min(10).max(1500),
  lastSeenLocation: z.string().min(2).max(160),
  academicBlock: z.string().min(2).max(100),
  roomNumber: z.string().max(40).optional().default(""),
  lostDateTime: z.string().min(4).max(60),
  additionalInfo: z.string().max(800).optional().default(""),
  photoUrls: z.array(ImageUrlOrDataSchema).max(4).optional().default([]),
  aiConsentGiven: z.boolean().default(true),
});

export const CreateFoundItemInputSchema = z.object({
  itemName: z.string().min(2).max(120),
  category: z.enum(ITEM_CATEGORIES),
  brand: z.string().max(80).default("Unknown"),
  colour: z.string().min(1).max(60),
  model: z.string().max(80).optional().default(""),
  condition: z.enum(ITEM_CONDITIONS),
  foundLocation: z.string().min(2).max(160),
  academicBlock: z.string().min(2).max(100),
  foundDateTime: z.string().min(4).max(60),
  description: z.string().min(8).max(1500),
  sensitiveDetailsConcealed: z.string().max(600).optional().default(""),
  intendedDepositLocation: z.string().min(2).max(160),
  photoUrls: z.array(ImageUrlOrDataSchema).min(1).max(4),
  aiConsentGiven: z.boolean().default(true),
  aiCharacteristics: ItemCharacteristicsSchema.nullable().optional(),
});

export const CreateClaimInputSchema = z.object({
  foundItemId: z.string().min(3).max(128),
  lostReportId: z.string().max(128).optional(),
  aiMatchId: z.string().max(128).optional(),
  evidence: z.object({
    serialNumber: z.string().max(120).optional().default(""),
    uniqueMarks: z.string().max(500).optional().default(""),
    accessories: z.string().max(300).optional().default(""),
    hiddenCharacteristics: z.string().max(600).optional().default(""),
    explanation: z.string().min(15).max(1500),
    receiptUrl: ImageUrlOrDataSchema.optional().or(z.literal("")),
    olderPhotoUrls: z.array(ImageUrlOrDataSchema).max(3).optional().default([]),
  }),
});
