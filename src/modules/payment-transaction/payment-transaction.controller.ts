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
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { JwtPayload } from '../../common/types/jwt-payload.type';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { CreatePaymentTransactionDto } from './dto/create-payment-transaction.dto';
import { ListPaymentTransactionsQueryDto } from './dto/list-payment-transactions-query.dto';
import { UpdatePaymentTransactionDto } from './dto/update-payment-transaction.dto';
import { XLSX_MIME_TYPE } from '../../common/utils/spreadsheet-export.util';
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
  @ApiOperation({
    summary: 'List payment transactions (newest first) with filters',
  })
  findAll(@Query() query: ListPaymentTransactionsQueryDto) {
    return this.paymentTransactionService.findAllAdmin(query);
  }

  @Get('export')
  @UseGuards(SuperAdminGuard)
  @ApiOperation({
    summary: 'Export filtered payment transactions as Excel (Super Admin)',
  })
  async exportXlsx(
    @Query() query: ListPaymentTransactionsQueryDto,
    @Res() res: Response,
  ) {
    const body = await this.paymentTransactionService.exportAdminXlsx(query);
    const date = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', XLSX_MIME_TYPE);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="transactions-${date}.xlsx"`,
    );
    res.send(body);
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
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: JwtPayload },
  ) {
    return this.paymentTransactionService.remove(id, req.user.sub);
  }
}
