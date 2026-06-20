import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { CreatePaymentTransactionDto } from './dto/create-payment-transaction.dto';
import { UpdatePaymentTransactionDto } from './dto/update-payment-transaction.dto';
import { PaymentTransactionService } from './payment-transaction.service';

@ApiTags('payment-transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.PAYMENTS_MANAGE)
@Controller('payment-transactions')
export class PaymentTransactionController {
  constructor(
    private readonly paymentTransactionService: PaymentTransactionService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a payment transaction' })
  create(@Body() dto: CreatePaymentTransactionDto) {
    return this.paymentTransactionService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all payment transactions' })
  findAll() {
    return this.paymentTransactionService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a payment transaction by id' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.paymentTransactionService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a payment transaction' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePaymentTransactionDto,
  ) {
    return this.paymentTransactionService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a payment transaction' })
  @ApiQuery({ name: 'deletedBy', required: false, type: Number })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Query('deletedBy', new ParseIntPipe({ optional: true })) deletedBy?: number,
  ) {
    return this.paymentTransactionService.remove(id, deletedBy);
  }
}
