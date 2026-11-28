import { hasPermission, type PermissionCheck, type PermissionScope } from "./permissions";

export const syncPermissionCodes = {
  recordAttendanceOffline: "attendance.records.record",
  recordProvisionalPaymentOffline: "finance.payments.record_provisional",
} as const;

export interface SyncDeviceAuthorization {
  ownerUserId: string;
  authorized: boolean;
  revokedAt?: string | null;
}

export interface SyncOperationIdentity {
  clientOperationId: string;
  scope: PermissionScope;
}

const offlinePermissionCodes = new Set<string>(
  Object.values(syncPermissionCodes),
);

export function isValidClientOperationId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

export function canSynchronizeOperation(
  check: PermissionCheck,
  device: SyncDeviceAuthorization,
  operation: SyncOperationIdentity,
): boolean {
  if (
    !device.authorized ||
    device.revokedAt ||
    !device.ownerUserId.trim() ||
    device.ownerUserId !== check.userId ||
    !offlinePermissionCodes.has(check.permission) ||
    !isValidClientOperationId(operation.clientOperationId) ||
    operation.scope.type !== check.scope.type ||
    operation.scope.id !== check.scope.id
  ) {
    return false;
  }

  return hasPermission(check);
}
