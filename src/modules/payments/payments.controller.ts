import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
  Param,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { ConfirmHdfcPaymentQueryDto } from './dto/confirm-hdfc-payment.dto';
import { CreateHdfcPaymentSessionDto } from './dto/create-hdfc-payment-session.dto';
import { HdfcGatewayWebhookService } from './hdfc-gateway-webhook.service';
import { PaymentsService } from './payments.service';

type RawBodyRequest = Request & { rawBody?: Buffer };

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly hdfcGatewayWebhookService: HdfcGatewayWebhookService,
  ) {}

  @Get('hdfc/status')
  @ApiOperation({ summary: 'Check if HDFC SmartGateway payments are enabled' })
  getHdfcStatus() {
    return {
      enabled: this.paymentsService.isHdfcEnabled(),
    };
  }

  @Post('hdfc/session')
  @ApiOperation({ summary: 'Create HDFC SmartGateway payment session' })
  createSession(@Body() dto: CreateHdfcPaymentSessionDto) {
    return this.paymentsService.createHdfcSession(dto);
  }

  @Get('hdfc/confirm')
  @ApiOperation({
    summary:
      'Confirm payment status after HDFC return URL (server-side order status)',
  })
  confirmPayment(@Query() query: ConfirmHdfcPaymentQueryDto) {
    return this.paymentsService.confirmFromReturn(query);
  }

  @Get('hdfc/return')
  @Post('hdfc/return')
  @ApiOperation({
    summary:
      'HDFC browser return URL (accepts GET/POST, redirects to frontend)',
  })
  async hdfcReturn(
    @Query() query: Record<string, string | undefined>,
    @Body() body: Record<string, unknown> | undefined,
    @Res() res: Response,
  ) {
    const bodyRecord = (body ?? {}) as Record<string, string | undefined>;
    const orderId = (
      query.orderId ??
      query.order_id ??
      bodyRecord.orderId ??
      bodyRecord.order_id
    )?.trim();

    let mobileNo = (query.mobileNo ?? bodyRecord.mobileNo)?.trim();

    if (!mobileNo && orderId) {
      mobileNo =
        (await this.paymentsService.getMobileForGatewayOrder(orderId)) ??
        undefined;
    }

    const redirectUrl = this.paymentsService.buildFrontendReturnRedirectUrl({
      orderId,
      order_id: orderId,
      mobileNo,
    });

    return res.redirect(302, redirectUrl);
  }

  @Post('webhook/hdfc')
  @HttpCode(200)
  @ApiOperation({
    summary: 'HDFC SmartGateway event webhook (Basic Auth, UAT/prod)',
  })
  hdfcGatewayEventWebhook(
    @Req() request: Request,
    @Body() body: unknown,
  ) {
    return this.hdfcGatewayWebhookService.handle(request, body);
  }

  @Post('webhook/hdfc/events/:eventId/reprocess')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.PAYMENTS_MANAGE)
  @ApiOperation({ summary: 'Re-process a stored FAILED HDFC webhook event' })
  reprocessHdfcWebhookEvent(@Param('eventId') eventId: string) {
    return this.hdfcGatewayWebhookService.reprocessFailedEvent(eventId);
  }

  @Post('hdfc/webhook')
  @ApiOperation({
    summary: 'Legacy HMAC webhook (deprecated — use POST /payments/webhook/hdfc)',
  })
  webhook(
    @Req() req: RawBodyRequest,
    @Body() payload: Record<string, unknown>,
    @Headers('x-webhook-signature') webhookSignature?: string,
    @Headers('x-juspay-signature') juspaySignature?: string,
  ) {
    const rawBody =
      req.rawBody?.length && req.rawBody.length > 0
        ? req.rawBody.toString('utf8')
        : JSON.stringify(payload);

    return this.paymentsService.handleWebhook(
      payload,
      webhookSignature ?? juspaySignature,
      rawBody,
    );
  }

  @Post('hdfc/orders/:orderId/sync')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.PAYMENTS_MANAGE)
  @ApiOperation({ summary: 'Re-fetch HDFC order status and sync payment' })
  syncGatewayOrder(@Param('orderId') orderId: string) {
    return this.paymentsService.syncByGatewayOrderId(orderId);
  }

  @Post('hdfc/reconcile-stale')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.PAYMENTS_MANAGE)
  @ApiOperation({
    summary:
      'Reconcile open/initiated checkouts older than HDFC_WEBHOOK_RECONCILE_STALE_MINUTES (default 15)',
  })
  reconcileStale() {
    return this.paymentsService.reconcileStaleOpenCheckouts();
  }
}