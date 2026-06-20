import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LookupUserByAadharDto } from './dto/lookup-user-by-aadhar.dto';
import { UserService } from './user.service';

@ApiTags('public-users')
@Controller('public/users')
export class PublicUserController {
  constructor(private readonly userService: UserService) {}

  @Post('lookup-by-aadhar')
  @ApiOperation({
    summary: 'Look up an existing user profile by Aadhar for form prefill',
  })
  lookupByAadhar(@Body() dto: LookupUserByAadharDto) {
    return this.userService.lookupByAadhar(dto.aadharNo);
  }
}
