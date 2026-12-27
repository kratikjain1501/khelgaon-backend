import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { UserService } from './user.service';

@ApiTags('public-contact')
@Controller('public/contact')
export class PublicContactController {
  constructor(private readonly userService: UserService) {}

  @Get('coaches')
  @SkipThrottle()
  @ApiOperation({ summary: 'List active coaches (name, sport, mobile) for contact page' })
  listCoaches() {
    return this.userService.listPublicCoaches();
  }
}