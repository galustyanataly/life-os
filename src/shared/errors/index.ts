export class LifeOSError extends Error {
  public constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}
export class ValidationError extends LifeOSError {}
export class DuplicateRegistrationError extends LifeOSError {}
export class IdempotencyConflictError extends LifeOSError {}
export class ConcurrentModificationError extends LifeOSError {}
export class MissingCryptoProviderError extends LifeOSError {}
export class ExportFormatError extends LifeOSError {}
export class BatchLimitExceededError extends LifeOSError {}
export class VaultLockedError extends LifeOSError {}
export class VaultAuthError extends LifeOSError {}
export class DriveAuthError extends LifeOSError {}
export class DriveQuotaError extends LifeOSError {}
