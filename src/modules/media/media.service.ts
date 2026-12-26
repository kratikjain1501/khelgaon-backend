import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import {
  ADMIN_MEDIA_UPLOAD_PURPOSES,
  MEDIA_ALLOWED_MIME_TYPES,
  MEDIA_MAX_UPLOAD_BYTES,
  type AdminMediaUploadPurpose,
  mediaFolderForPurpose,
} from '../../common/constants/media-upload.constants';
import { DatabaseService } from '../../database/database.service';
import { user, userDetail } from '../../database/schema';
import { OtpService } from '../otp/otp.service';
import { UserDetailService } from '../user-detail/user-detail.service';
import { UserService } from '../user/user.service';
import { CloudinaryService } from './cloudinary.service';

@Injectable()
export class MediaService {
  constructor(
    private readonly cloudinaryService: CloudinaryService,
    private readonly otpService: OtpService,
    private readonly userService: UserService,
    private readonly userDetailService: UserDetailService,
    private readonly databaseService: DatabaseService,
  ) {}

  assertValidImageFile(file: Express.Multer.File | undefined) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Image file is required');
    }

    if (file.size > MEDIA_MAX_UPLOAD_BYTES) {
      throw new BadRequestException('Image must be 500 KB or smaller');
    }

    const mimeType = file.mimetype?.toLowerCase();
    if (
      !mimeType ||
      !MEDIA_ALLOWED_MIME_TYPES.includes(
        mimeType as (typeof MEDIA_ALLOWED_MIME_TYPES)[number],
      )
    ) {
      throw new BadRequestException('Image must be JPG, PNG or WebP');
    }

    return file;
  }

  async uploadAdminImage(
    file: Express.Multer.File,
    purpose: AdminMediaUploadPurpose,
  ) {
    this.assertValidImageFile(file);

    if (!ADMIN_MEDIA_UPLOAD_PURPOSES.includes(purpose)) {
      throw new BadRequestException('Invalid upload purpose');
    }

    return this.cloudinaryService.uploadImageBuffer(file.buffer, {
      folder: mediaFolderForPurpose(purpose),
    });
  }

  async uploadStudentProfileImage(input: {
    file: Express.Multer.File;
    verificationToken: string;
    aadharNo: string;
    mobileNo: string;
  }) {
    const file = this.assertValidImageFile(input.file);
    const aadharNo = input.aadharNo.trim();
    const mobileNo = input.mobileNo.trim();

    if (!aadharNo) {
      throw new BadRequestException('Aadhar number is required');
    }

    if (!mobileNo) {
      throw new BadRequestException('Mobile number is required');
    }

    await this.otpService.assertActiveVerificationToken(
      input.verificationToken,
      'enrollment',
      mobileNo,
    );

    const lookup = await this.userService.lookupByAadhar(aadharNo);

    if (lookup.found && lookup.user) {
      if (lookup.user.mobileNo !== mobileNo) {
        throw new BadRequestException(
          'This Aadhar is not linked to the verified mobile number',
        );
      }
    }

    if (lookup.found) {
      const existingUserId = await this.findUserIdByAadhar(aadharNo);

      if (existingUserId) {
        const existingDetail =
          await this.userDetailService.findByUserId(existingUserId);
        const existingPhotoUrl = existingDetail?.photoUrl?.trim();

        if (existingPhotoUrl) {
          return {
            url: existingPhotoUrl,
            publicId: this.extractPublicIdFromUrl(existingPhotoUrl),
            alreadyHadPhoto: true,
          };
        }
      }
    }

    const uploaded = await this.cloudinaryService.uploadImageBuffer(
      file.buffer,
      {
        folder: mediaFolderForPurpose('student_profile'),
        publicId: `student_${aadharNo}`,
      },
    );

    if (lookup.found) {
      const existingUserId = await this.findUserIdByAadhar(aadharNo);

      if (existingUserId) {
        await this.persistPhotoUrlForUser(existingUserId, uploaded.url);
      }
    }

    return uploaded;
  }

  private async findUserIdByAadhar(aadharNo: string) {
    const [record] = await this.databaseService.db
      .select({ userId: user.userId })
      .from(user)
      .where(and(eq(user.aadharNo, aadharNo), eq(user.isDeleted, 0)))
      .limit(1);

    return record?.userId ?? null;
  }

  private async persistPhotoUrlForUser(userId: number, photoUrl: string) {
    const existingDetail = await this.userDetailService.findByUserId(userId);
    const now = new Date();

    if (existingDetail) {
      await this.databaseService.db
        .update(userDetail)
        .set({ photoUrl, modifiedOn: now })
        .where(eq(userDetail.userId, userId));

      return;
    }

    const [account] = await this.databaseService.db
      .select({
        userId: user.userId,
        name: user.name,
        fatherName: user.fatherName,
      })
      .from(user)
      .where(eq(user.userId, userId))
      .limit(1);

    if (!account) {
      return;
    }

    await this.userDetailService.upsertForUser({
      userId: account.userId,
      name: account.name,
      fatherName: account.fatherName,
      photoUrl,
    });
  }

  private extractPublicIdFromUrl(url: string) {
    const marker = '/upload/';
    const uploadIndex = url.indexOf(marker);

    if (uploadIndex === -1) {
      return '';
    }

    const path = url.slice(uploadIndex + marker.length);
    const withoutVersion = path.replace(/^v\d+\//, '');
    const withoutExtension = withoutVersion.replace(/\.[a-z0-9]+$/i, '');

    return decodeURIComponent(withoutExtension);
  }
}