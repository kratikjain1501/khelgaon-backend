import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  getJsonHttps,
  postJsonHttps,
} from '../../common/utils/outbound-https';

export type HdfcCreateSessionInput = {
  orderId: string;
  amount: string;
  customerId: string;
  customerEmail: string;
  customerPhone: string;
  firstName?: string;
  lastName?: string;
  description?: string;
  returnUrl: string;
  udf1?: string;
  expiryInMins?: number;
};

export type HdfcRefundInput = {
  uniqueRequestId: string;
  amount?: number;
};

type HdfcApiError = {
  error_message?: string;
  user_message?: string;
  error_code?: string;
  status?: string;
};

@Injectable()
export class HdfcSmartGatewayClient {
  private readonly logger = new Logger(HdfcSmartGatewayClient.name);

  constructor(private readonly configService: ConfigService) {}

  isEnabled() {
    return (
      this.configService.get<boolean>('hdfcSmartGateway.enabled', false) &&
      Boolean(this.configService.get<string>('hdfcSmartGateway.apiKey')) &&
      Boolean(this.configService.get<string>('hdfcSmartGateway.merchantId'))
    );
  }

  private getFetchTimeoutMs() {
    return this.configService.get<number>(
      'hdfcSmartGateway.fetchTimeoutMs',
      30000,
    );
  }

  private getConfig() {
    const apiKey = this.configService.get<string>('hdfcSmartGateway.apiKey');
    const merchantId = this.configService.get<string>(
      'hdfcSmartGateway.merchantId',
    );
    const baseUrl = this.configService.get<string>('hdfcSmartGateway.baseUrl');
    const resellerId = this.configService.get<string>(
      'hdfcSmartGateway.resellerId',
      'hdfc_reseller',
    );
    const paymentPageClientId = this.configService.get<string>(
      'hdfcSmartGateway.paymentPageClientId',
      'hdfcmaster',
    );

    if (!apiKey || !merchantId || !baseUrl) {
      throw new ServiceUnavailableException(
        'HDFC SmartGateway is not configured',
      );
    }

    return {
      apiKey,
      merchantId,
      baseUrl: baseUrl.replace(/\/$/, ''),
      resellerId,
      paymentPageClientId,
    };
  }

  private authHeader(apiKey: string) {
    return `Basic ${Buffer.from(apiKey, 'utf8').toString('base64')}`;
  }

  private buildHeaders(apiKey: string, merchantId: string, customerId: string, resellerId: string) {
    return {
      Authorization: this.authHeader(apiKey),
      'Content-Type': 'application/json',
      'x-merchantid': merchantId,
      'x-customerid': customerId,
      'x-resellerid': resellerId,
    };
  }

  private formatNetworkError(error: unknown) {
    if (error instanceof Error && error.cause instanceof Error) {
      return `${error.message} (cause: ${error.cause.message})`;
    }

    return error instanceof Error ? error.message : String(error);
  }

  private async request<T>(
    method: 'GET' | 'POST',
    path: string,
    customerId: string,
    body?: unknown,
  ): Promise<T> {
    const { apiKey, merchantId, baseUrl, resellerId } = this.getConfig();
    const url = `${baseUrl}${path}`;
    const headers = this.buildHeaders(apiKey, merchantId, customerId, resellerId);
    const timeoutMs = this.getFetchTimeoutMs();

    try {
      const response =
        method === 'GET'
          ? await getJsonHttps<T & HdfcApiError>(url, headers, timeoutMs)
          : await postJsonHttps<T & HdfcApiError>(
              url,
              headers,
              body,
              timeoutMs,
            );

      const payload = response.data;

      if (response.status < 200 || response.status >= 300) {
        const orderId =
          typeof (payload as Record<string, unknown>).order_id === 'string'
            ? (payload as Record<string, unknown>).order_id
            : 'unknown';
        this.logger.error(
          `HDFC ${method} ${path} failed (${response.status}) order=${orderId}: ${
            payload.error_message ?? payload.user_message ?? 'request failed'
          }`,
        );

        throw new ServiceUnavailableException(
          payload.user_message ??
            payload.error_message ??
            'HDFC SmartGateway request failed',
        );
      }

      return payload;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      this.logger.error(
        `HDFC ${method} ${path} network error: ${this.formatNetworkError(error)}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new BadGatewayException(
        'Could not reach HDFC SmartGateway. Check your internet connection and try again.',
      );
    }
  }

  extractPaymentLink(sessionResponse: Record<string, unknown>): string | null {
    const paymentLinks = sessionResponse.payment_links as
      | Record<string, unknown>
      | undefined;

    if (paymentLinks) {
      const webLink = paymentLinks.web;
      if (typeof webLink === 'string' && webLink.length > 0) {
        return webLink;
      }
    }

    const legacyLink = sessionResponse.payment_link;
    if (typeof legacyLink === 'string' && legacyLink.length > 0) {
      return legacyLink;
    }

    return null;
  }

  async createPaymentSession(input: HdfcCreateSessionInput) {
    const { paymentPageClientId, merchantId } = this.getConfig();

    const payload = await this.request<Record<string, unknown>>(
      'POST',
      '/session',
      input.customerId,
      {
        order_id: input.orderId,
        amount: input.amount,
        customer_id: input.customerId,
        customer_email: input.customerEmail,
        customer_phone: input.customerPhone,
        payment_page_client_id: paymentPageClientId,
        action: 'paymentPage',
        return_url: input.returnUrl,
        first_name: input.firstName,
        last_name: input.lastName,
        description: input.description ?? 'Khelgaon payment',
        currency: 'INR',
        ...(input.udf1 ? { udf1: input.udf1 } : {}),
        ...(input.expiryInMins != null && input.expiryInMins > 0
          ? {
              metadata: {
                expiryInMins: String(Math.floor(input.expiryInMins)),
              },
            }
          : {}),
      },
    );

    const paymentUrl = this.extractPaymentLink(payload);

    if (!paymentUrl) {
      this.logger.error(
        `HDFC session missing payment link for order ${input.orderId}`,
      );
      throw new ServiceUnavailableException(
        'Payment link was not returned by HDFC SmartGateway',
      );
    }

    return {
      orderId: input.orderId,
      paymentUrl,
      merchantId,
      raw: payload,
    };
  }

  async getOrderStatus(orderId: string, customerId: string) {
    return this.request<Record<string, unknown>>(
      'GET',
      `/orders/${encodeURIComponent(orderId)}`,
      customerId,
    );
  }

  async createRefund(
    orderId: string,
    customerId: string,
    input: HdfcRefundInput,
  ) {
    return this.request<Record<string, unknown>>(
      'POST',
      `/orders/${encodeURIComponent(orderId)}/refunds`,
      customerId,
      {
        unique_request_id: input.uniqueRequestId,
        ...(input.amount !== undefined ? { amount: input.amount } : {}),
      },
    );
  }
}