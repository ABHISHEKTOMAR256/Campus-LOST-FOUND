import type { ComplaintStatus, FoundItemStatus } from "@/types/domain";

export const LPU_ACADEMIC_BLOCKS = [
  "Block 1 - Administrative Block",
  "Block 13 - School of Business",
  "Block 14 - Humanities & Social Sciences",
  "Block 25 - Uni-Mall & Food Court",
  "Block 26 - Central Library",
  "Block 29 - Auditorium & Student Welfare",
  "Block 32 - Computer Science & Engineering",
  "Block 33 - Engineering & Labs",
  "Block 34 - Electronics & Robotics",
  "Block 36 - Architecture & Design",
  "Block 38 - Innovation Studio",
  "Block 55 - Polytechnic & Applied Sciences",
  "Baldev Raj Mittal Unipolis",
  "Shanti Devi Mittal Indoor Sports Complex",
  "Boys Hostel Area (BH-1 to BH-8)",
  "Girls Hostel Area (GH-1 to GH-6)",
  "Main Gate / Campus Transit Stop",
  "Other Campus Location",
] as const;

export const PROTOTYPE_COLLECTION_POINTS_DEFAULT = [
  {
    id: "cp-central-desk",
    name: "Prototype Desk A — Central Library Ground Reception",
    building: "Block 26 (Prototype Demo Point)",
    roomOrCounter: "Counter LF-01",
    instructions:
      "Bring your LPU University ID Card and present your single-use collection OTP or QR token to the assigned staff member.",
    timings: "Mon–Sat, 9:00 AM – 6:00 PM",
    isActive: true,
    isOfficialVerified: false,
  },
  {
    id: "cp-unimall-desk",
    name: "Prototype Desk B — Uni-Mall Student Help Booth",
    building: "Block 25 (Prototype Demo Point)",
    roomOrCounter: "Booth LF-02",
    instructions:
      "Verification requires matching single-use OTP/QR token and physical inspection of student ID.",
    timings: "Mon–Sun, 10:00 AM – 7:00 PM",
    isActive: true,
    isOfficialVerified: false,
  },
  {
    id: "cp-block32-security",
    name: "Prototype Desk C — Block 32 Security Counter",
    building: "Block 32 (Prototype Demo Point)",
    roomOrCounter: "Ground Floor Guard Desk",
    instructions:
      "For electronics, laptops, and ID cards recovered in the engineering wing. Prototype demonstration point only.",
    timings: "Mon–Sat, 8:30 AM – 8:00 PM",
    isActive: true,
    isOfficialVerified: false,
  },
];

export const COMPLAINT_STATUS_INSTRUCTIONS: Record<ComplaintStatus, string> = {
  "Complaint Submitted":
    "Your lost-item report has been logged. Our AI analysis pipeline is preparing your item profile.",
  "AI Analysis Completed":
    "Gemini AI has extracted structured characteristics from your submission.",
  "Searching for Match":
    "Your report is actively indexed and being checked against incoming found items.",
  "Potential Match Found":
    "Gemini AI found a potential match! Inspect the candidate item and submit ownership proof.",
  "Ownership Proof Required":
    "Please provide hidden identifiers, serial numbers, receipts, or older photos to verify ownership.",
  "Verification Pending":
    "Your ownership claim and evidence are queued for human administrator review.",
  "Claim Approved":
    "An administrator has verified your claim and assigned a collection point.",
  "Ready for Collection":
    "Your single-use collection OTP & QR token are active. Visit the assigned point with your ID.",
  "Successfully Returned":
    "Security staff confirmed physical handover. Please confirm receipt on your dashboard.",
  "Complaint Closed":
    "Recovery completed and case archived. Thank you for using LPU Smart Lost & Found.",
  "Claim Rejected":
    "The submitted claim could not be verified. Review the administrator's note for next steps.",
  "Additional Evidence Required":
    "Administrator requested clearer or additional proof of ownership before approval.",
  "Complaint Cancelled":
    "You cancelled this lost-item complaint.",
};

export const STATUS_BADGE_STYLES: Record<string, string> = {
  "Complaint Submitted": "bg-slate-100 text-slate-700 border-slate-200",
  "AI Analysis Completed": "bg-blue-50 text-blue-700 border-blue-200",
  "Searching for Match": "bg-amber-50 text-amber-800 border-amber-200",
  "Potential Match Found": "bg-orange-50 text-[#C85A00] border-orange-200",
  "Ownership Proof Required": "bg-amber-50 text-amber-800 border-amber-200",
  "Verification Pending": "bg-amber-50 text-amber-800 border-amber-200",
  "Claim Approved": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Ready for Collection": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Successfully Returned": "bg-green-100 text-green-800 border-green-300",
  "Complaint Closed": "bg-slate-100 text-slate-700 border-slate-200",
  "Claim Rejected": "bg-red-50 text-red-700 border-red-200",
  "Additional Evidence Required": "bg-amber-50 text-amber-800 border-amber-200",
  "Complaint Cancelled": "bg-slate-100 text-slate-500 border-slate-200",
  "Available for Claim": "bg-emerald-50 text-emerald-700 border-emerald-200",
  Archived: "bg-slate-100 text-slate-600 border-slate-200",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  ADDITIONAL_EVIDENCE_REQUIRED: "bg-amber-50 text-amber-800 border-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REJECTED: "bg-red-50 text-red-700 border-red-200",
  COMPLETED: "bg-green-100 text-green-800 border-green-300",
};

export function isFoundItemAvailable(status: FoundItemStatus): boolean {
  return status === "Available for Claim" || status === "Potential Match Found";
}
