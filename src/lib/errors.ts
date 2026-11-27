export class AppError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = "APPLICATION_ERROR") {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
