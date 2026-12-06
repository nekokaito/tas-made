export interface CmsNotificationEmailSettings {
  email: string | null;
  lastSentAt: string | null;
  pending: number;
  failed: number;
  lastError: string | null;
  configured: boolean;
}
