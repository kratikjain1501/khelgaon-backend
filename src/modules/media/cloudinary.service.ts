import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'stream';

export type CloudinaryUploadResult = {
  url: string;
  publicId: string;
};

@Injectable()
export class CloudinaryService {
  private configured = false;

  constructor(private readonly configService: ConfigService) {}

  private resolveCloudinaryUrl() {
    return (
      this.configService.get<string>('cloudinary.url')?.trim() ||
      process.env.CLOUDINARY_URL?.trim() ||
      ''
    );
  }

  private ensureConfigured() {
    if (this.configured) {
      return;
    }

    const cloudinaryUrl = this.resolveCloudinaryUrl();

    if (!cloudinaryUrl) {
      throw new ServiceUnavailableException(
        'Image uploads are not configured (missing CLOUDINARY_URL)',
      );
    }

    process.env.CLOUDINARY_URL = cloudinaryUrl;
    cloudinary.config(true);
    cloudinary.config({ secure: true });

    this.configured = true;
  }

  uploadImageBuffer(
    buffer: Buffer,
    options: {
      folder: string;
      publicId?: string;
    },
  ): Promise<CloudinaryUploadResult> {
    this.ensureConfigured();

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: options.folder,
          ...(options.publicId ? { public_id: options.publicId } : {}),
          resource_type: 'image',
          overwrite: true,
        },
        (error, result) => {
          if (error || !result?.secure_url || !result.public_id) {
            reject(
              error ??
                new InternalServerErrorException('Cloudinary upload failed'),
            );
            return;
          }

          resolve({
            url: result.secure_url,
            publicId: result.public_id,
          });
        },
      );

      Readable.from(buffer).pipe(uploadStream);
    });
  }
}