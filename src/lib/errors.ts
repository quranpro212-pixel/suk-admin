import type { ApiErrorBody, ApiErrorCode } from '@/shared';

/** Error thrown for any non-2xx API response (or network failure). */
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string[]>;
  readonly requestId?: string;
  /** Machine-readable reason (e.g. TOTP_REQUIRED) for errors the UI handles specially. */
  readonly code?: ApiErrorCode;

  constructor(status: number, body: Partial<ApiErrorBody> | null, fallback = 'Something went wrong. Please try again.') {
    super(body?.message || fallback);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = body?.fieldErrors ?? {};
    this.requestId = body?.requestId;
    this.code = body?.code;
  }

  /** First validation message for a form field, if any. */
  field(name: string): string | undefined {
    return this.fieldErrors[name]?.[0];
  }
}

export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
