export class UpsertUserDetailDto {
  userId: number;
  name: string;
  fatherName: string;
  correspondenceAddress?: string | null;
  permanentAddress?: string | null;
  bloodGroup?: string | null;
  pincode?: string | null;
  dateOfBirth?: string | null;
  emergencyNumber?: string | null;
  occupation?: string | null;
  photoUrl?: string | null;
}
