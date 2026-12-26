import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import {
  ADMIN_MEDIA_UPLOAD_PURPOSES,
  MEDIA_MAX_UPLOAD_BYTES,
  type AdminMediaUploadPurpose,
} from '../../common/constants/media-upload.constants';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequireAnyPermissions } from '../../common/decorators/require-any-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { MediaService } from './media.service';

const uploadInterceptorOptions = {
  storage: memoryStorage(),
  limits: { fileSize: MEDIA_MAX_UPLOAD_BYTES },
};

@ApiTags('media')
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post('upload')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequireAnyPermissions(
    PERMISSIONS.MASTER_DATA_MANAGE,
    PERMISSIONS.USERS_MANAGE,
  )
  @UseInterceptors(FileInterceptor('file', uploadInterceptorOptions))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['purpose', 'file'],
      properties: {
        purpose: {
          type: 'string',
          enum: [...ADMIN_MEDIA_UPLOAD_PURPOSES],
        },
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Upload an image for admin-managed content' })
  uploadAdmin(
    @UploadedFile() file: Express.Multer.File,
    @Body('purpose') purpose: string,
  ) {
    if (!purpose?.trim()) {
      throw new BadRequestException('Upload purpose is required');
    }

    if (!ADMIN_MEDIA_UPLOAD_PURPOSES.includes(purpose as AdminMediaUploadPurpose)) {
      throw new BadRequestException('Invalid upload purpose');
    }

    return this.mediaService.uploadAdminImage(
      file,
      purpose as AdminMediaUploadPurpose,
    );
  }

  @Post('upload/student-profile')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('file', uploadInterceptorOptions))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'verificationToken', 'aadharNo', 'mobileNo'],
      properties: {
        file: { type: 'string', format: 'binary' },
        verificationToken: { type: 'string' },
        aadharNo: { type: 'string' },
        mobileNo: { type: 'string' },
      },
    },
  })
  @ApiOperation({
    summary:
      'Upload a student profile photo during enrollment (requires verified OTP token)',
  })
  uploadStudentProfile(
    @UploadedFile() file: Express.Multer.File,
    @Body('verificationToken') verificationToken: string,
    @Body('aadharNo') aadharNo: string,
    @Body('mobileNo') mobileNo: string,
  ) {
    if (!verificationToken?.trim()) {
      throw new BadRequestException('Verification token is required');
    }

    return this.mediaService.uploadStudentProfileImage({
      file,
      verificationToken,
      aadharNo,
      mobileNo,
    });
  }
}