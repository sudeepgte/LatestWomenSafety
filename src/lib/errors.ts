export class AppError extends Error {
  status: number;
  code: string;
  details?: Record<string, string>;

  constructor(message: string, status = 400, code = "APPLICATION_ERROR", details?: Record<string, string>) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
