export type StoreErrorCode =
  | 'unavailable'
  | 'migration'
  | 'newer-schema'
  | 'quota'
  | 'invalid-event'
  | 'payload-too-large'
  | 'view-failed'
  | 'import-invalid';

export class StoreError extends Error {
  readonly code: StoreErrorCode;

  constructor(code: StoreErrorCode, message?: string, options?: ErrorOptions) {
    super(message ?? code, options);
    this.name = 'StoreError';
    this.code = code;
  }
}

export type ImportErrorReason =
  | 'not-json'
  | 'wrong-format'
  | 'newer-version'
  | 'invalid-events'
  | 'too-large';

export class ImportError extends StoreError {
  readonly reason: ImportErrorReason;
  readonly invalidCount: number;

  constructor(reason: ImportErrorReason, invalidCount = 0, message?: string, options?: ErrorOptions) {
    super('import-invalid', message ?? `import rejected: ${reason}`, options);
    this.name = 'ImportError';
    this.reason = reason;
    this.invalidCount = invalidCount;
  }
}
