import type { PermissionGrant, PermissionScope, RoleCode } from "./permissions";

export const notificationPermissionCodes = {
  readOwnNotifications: "notifications.read_own",
  manageOwnPreferences: "notifications.preferences.manage_own",
  manageOwnPushSubscriptions: "notifications.push_subscriptions.manage_own",
} as const;

const userRoles = [
  "PRES",
  "SG",
  "TG",
  "VP",
  "ORG",
  "BUR",
  "MEM",
  "ENC_I",
  "ENC_E",
  "COL",
  "PAR",
  "STU",
  "ADMIN_TECH",
] as const satisfies readonly RoleCode[];

export function getInitialNotificationPermissionGrants(
  scope: PermissionScope,
): readonly PermissionGrant[] {
  if (scope.type !== "organization") {
    return [];
  }

  return userRoles.flatMap((role) =>
    [
      notificationPermissionCodes.readOwnNotifications,
      notificationPermissionCodes.manageOwnPreferences,
      notificationPermissionCodes.manageOwnPushSubscriptions,
    ].map((permission) => ({
      role,
      permission,
      scope,
      scopeMode: "exact" as const,
      effect: "allow" as const,
    })),
  );
}

export function canManageOwnNotificationResource(
  actorUserId: string,
  ownerUserId: string,
): boolean {
  return (
    actorUserId.trim().length > 0 &&
    ownerUserId.trim().length > 0 &&
    actorUserId === ownerUserId
  );
}
