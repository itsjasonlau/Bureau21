/** Shared by the report form, the API and the admin queue. No server imports. */

export const REPORT_CONTENT_TYPES = ["chat", "quickpost", "board", "profile", "syndicate"] as const;
export type ReportContentType = (typeof REPORT_CONTENT_TYPES)[number];

export const CONTENT_TYPE_LABELS: Record<ReportContentType, string> = {
  chat: "Chat message",
  quickpost: "Quick post",
  board: "Board post",
  profile: "Profile",
  syndicate: "Syndicate",
};

export const REPORT_REASONS = [
  "harassment",
  "sexual",
  "hate",
  "danger",
  "personal_info",
  "spam",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REASON_LABELS: Record<ReportReason, string> = {
  harassment: "Bullying or harassment",
  sexual: "Sexual content",
  hate: "Hate speech",
  danger: "Threats or someone in danger",
  personal_info: "Sharing or asking for personal information",
  spam: "Spam or scam",
  other: "Something else",
};

export const REPORT_NOTE_MAX = 300;
