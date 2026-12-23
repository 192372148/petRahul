export interface AppResult<T> {
  isSuccess: boolean;
  isFailure: boolean;
  data?: T;
  error?: string;
}

export function ok<T>(data?: T): AppResult<T> {
  return { isSuccess: true, isFailure: false, data };
}

export function fail<T = never>(error: string): AppResult<T> {
  return { isSuccess: false, isFailure: true, error };
}
