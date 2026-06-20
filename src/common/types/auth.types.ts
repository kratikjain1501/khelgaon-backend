export type UserRoleClaim = {
  roleId: number;
  roleName: string;
  sportsId: number | null;
};

export type AuthenticatedUser = {
  id: number;
  username: string | null;
  name: string;
  mobileNo: string;
  authType: 'password' | 'otp';
  roles: UserRoleClaim[];
  permissions: string[];
  linkedStudentCount?: number;
};
