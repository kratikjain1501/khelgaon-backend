import { SetMetadata } from '@nestjs/common';
import type { Permission } from '../constants/permissions.constants';

export const PERMISSIONS_ANY_KEY = 'permissions_any';

export const RequireAnyPermissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_ANY_KEY, permissions);
