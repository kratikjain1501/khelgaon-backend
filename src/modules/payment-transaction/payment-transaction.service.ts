import { Injectable, NotFoundException } from '@nestjs/common';
import { and, count, desc, eq, ilike } from 'drizzle-orm';
import { buildPaginatedMeta } from '../../common/types/paginated-response.type';
import {
  buildXlsxBuffer,
  type SpreadsheetColumn,
} from '../../common/utils/spreadsheet-export.util';
import { assertNoReferences } from '../../common/utils/reference-guard.util';
import { DatabaseService } from '../../database/database.service';
import {
  bookings,
  enrollment,
  feePeriod,
  paymentTransaction,
  sports,
  user,
} from '../../database/schema';
import { SportsService } from '../sports/sports.service';
import { UserService } from '../user/user.service';
import { extractBankTxnIdFromPaymentResponse } from '../payments/hdfc-payment-status.util';
import { CreatePaymentTransactionDto } from './dto/create-payment-transaction.dto';
import { ListPaymentTransactionsQueryDto } from './dto/list-payment-transactions-query.dto';
import { UpdatePaymentTransactionDto } from './dto/update-payment-transaction.dto';

export const PAYMENT_TRANSACTION_EXPORT_MAX_ROWS = 10_000;

export type AdminPaymentTransactionRow = {
  transactionId: number;
  transDate: string | null;
  createdOn: string | null;
  amount: string | null;
  status: string;
  gatewayOrderId: string | null;
  userId: number;
  userName: string;
  mobileNo: string;
  sportsId: number | null;
  sportsName: string | null;
  enrollmentId: number | null;
  bookingId: number | null;
  studentName: string | null;
  periodName: string | null;
  coverageStart: string | null;
  coverageEnd: string | null;
  bankTxnId: string | null;
};

@Injectable()
export class PaymentTransactionService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly userService: UserService,
    private readonly sportsService: SportsService,
  ) {}

  async create(dto: CreatePaymentTransactionDto) {
    await this.userService.findOne(dto.userId);
    await this.sportsService.findOne(dto.sportsId);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(paymentTransaction)
      .values({
        transDate: new Date(dto.transDate),
        userId: dto.userId,
        status: dto.status,
        response: dto.response,
        sportsId: dto.sportsId,
        isActive: dto.isActive ?? 1,
        createdBy: dto.createdBy,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return created;
  }

  private buildAdminListConditions(query: ListPaymentTransactionsQueryDto) {
    const conditions = [eq(paymentTransaction.isDeleted, 0)];

    if (query.sportsId != null) {
      conditions.push(eq(paymentTransaction.sportsId, query.sportsId));
    }

    if (query.mobileNo?.trim()) {
      conditions.push(ilike(user.mobileNo, `%${query.mobileNo.trim()}%`));
    }

    if (query.enrollmentId != null) {
      conditions.push(eq(enrollment.enrollmentId, query.enrollmentId));
    }

    if (query.status) {
      conditions.push(eq(paymentTransaction.status, query.status));
    }

    return and(...conditions);
  }

  async findAllAdmin(query: ListPaymentTransactionsQueryDto) {
    const whereClause = this.buildAdminListConditions(query);
    const offset = (query.page - 1) * query.limit;

    const [countRow] = await this.databaseService.db
      .select({ total: count() })
      .from(paymentTransaction)
      .innerJoin(user, eq(paymentTransaction.userId, user.userId))
      .leftJoin(
        enrollment,
        and(
          eq(enrollment.transactionId, paymentTransaction.transactionId),
          eq(enrollment.isDeleted, 0),
        ),
      )
      .where(whereClause);

    const total = Number(countRow?.total ?? 0);

    const records = await this.databaseService.db
      .select({
        transactionId: paymentTransaction.transactionId,
        transDate: paymentTransaction.transDate,
        createdOn: paymentTransaction.createdOn,
        amount: paymentTransaction.amount,
        status: paymentTransaction.status,
        gatewayOrderId: paymentTransaction.gatewayOrderId,
        response: paymentTransaction.response,
        userId: paymentTransaction.userId,
        userName: user.name,
        mobileNo: user.mobileNo,
        sportsId: paymentTransaction.sportsId,
        sportsName: sports.sportsName,
        enrollmentId: enrollment.enrollmentId,
        studentName: enrollment.studentName,
        periodName: feePeriod.periodName,
        coverageStart: enrollment.startDate,
        coverageEnd: enrollment.endDate,
        bookingId: bookings.bookingId,
      })
      .from(paymentTransaction)
      .innerJoin(user, eq(paymentTransaction.userId, user.userId))
      .leftJoin(sports, eq(paymentTransaction.sportsId, sports.sportsId))
      .leftJoin(
        enrollment,
        and(
          eq(enrollment.transactionId, paymentTransaction.transactionId),
          eq(enrollment.isDeleted, 0),
        ),
      )
      .leftJoin(feePeriod, eq(enrollment.periodId, feePeriod.periodId))
      .leftJoin(
        bookings,
        eq(bookings.transactionId, paymentTransaction.transactionId),
      )
      .where(whereClause)
      .orderBy(desc(paymentTransaction.createdOn), desc(paymentTransaction.transactionId))
      .limit(query.limit)
      .offset(offset);

    return {
      data: records.map((record) => this.mapAdminRow(record)),
      meta: buildPaginatedMeta(query.page, query.limit, total),
    };
  }

  async exportAdminXlsx(query: ListPaymentTransactionsQueryDto) {
    const whereClause = this.buildAdminListConditions(query);

    const records = await this.databaseService.db
      .select({
        transactionId: paymentTransaction.transactionId,
        transDate: paymentTransaction.transDate,
        createdOn: paymentTransaction.createdOn,
        amount: paymentTransaction.amount,
        status: paymentTransaction.status,
        gatewayOrderId: paymentTransaction.gatewayOrderId,
        response: paymentTransaction.response,
        userId: paymentTransaction.userId,
        userName: user.name,
        mobileNo: user.mobileNo,
        sportsId: paymentTransaction.sportsId,
        sportsName: sports.sportsName,
        enrollmentId: enrollment.enrollmentId,
        studentName: enrollment.studentName,
        periodName: feePeriod.periodName,
        coverageStart: enrollment.startDate,
        coverageEnd: enrollment.endDate,
        bookingId: bookings.bookingId,
      })
      .from(paymentTransaction)
      .innerJoin(user, eq(paymentTransaction.userId, user.userId))
      .leftJoin(sports, eq(paymentTransaction.sportsId, sports.sportsId))
      .leftJoin(
        enrollment,
        and(
          eq(enrollment.transactionId, paymentTransaction.transactionId),
          eq(enrollment.isDeleted, 0),
        ),
      )
      .leftJoin(feePeriod, eq(enrollment.periodId, feePeriod.periodId))
      .leftJoin(
        bookings,
        eq(bookings.transactionId, paymentTransaction.transactionId),
      )
      .where(whereClause)
      .orderBy(desc(paymentTransaction.createdOn), desc(paymentTransaction.transactionId))
      .limit(PAYMENT_TRANSACTION_EXPORT_MAX_ROWS);

    const rows = records.map((record) => this.mapAdminRow(record));
    const columns: SpreadsheetColumn<AdminPaymentTransactionRow>[] = [
      { header: 'Transaction ID', value: (row) => row.transactionId },
      { header: 'Date', value: (row) => row.transDate },
      { header: 'Created On', value: (row) => row.createdOn },
      { header: 'Amount (INR)', value: (row) => row.amount },
      { header: 'Status', value: (row) => row.status },
      { header: 'Gateway Order ID', value: (row) => row.gatewayOrderId },
      { header: 'User ID', value: (row) => row.userId },
      { header: 'Name', value: (row) => row.userName },
      { header: 'Mobile', value: (row) => row.mobileNo },
      { header: 'Sport', value: (row) => row.sportsName },
      { header: 'Enrollment ID', value: (row) => row.enrollmentId },
      { header: 'Booking ID', value: (row) => row.bookingId },
    ];

    return buildXlsxBuffer(rows, columns, 'Transactions');
  }

  private parseCoverageDate(value: string | Date | null | undefined) {
    if (value == null) {
      return null;
    }

    if (value instanceof Date) {
      return value.toISOString().slice(0, 10);
    }

    return String(value).slice(0, 10);
  }

  private mapAdminRow(record: {
    transactionId: number;
    transDate: Date | null;
    createdOn: Date | null;
    amount: string | null;
    status: string;
    gatewayOrderId: string | null;
    response: string;
    userId: number;
    userName: string;
    mobileNo: string;
    sportsId: number | null;
    sportsName: string | null;
    enrollmentId: number | null;
    studentName: string | null;
    periodName: string | null;
    coverageStart: string | Date | null;
    coverageEnd: string | Date | null;
    bookingId: number | null;
  }): AdminPaymentTransactionRow {
    return {
      transactionId: record.transactionId,
      transDate: record.transDate?.toISOString() ?? null,
      createdOn: record.createdOn?.toISOString() ?? null,
      amount: record.amount,
      status: record.status,
      gatewayOrderId: record.gatewayOrderId,
      userId: record.userId,
      userName: record.userName,
      mobileNo: record.mobileNo,
      sportsId: record.sportsId,
      sportsName: record.sportsName,
      enrollmentId: record.enrollmentId,
      bookingId: record.bookingId,
      studentName: record.studentName,
      periodName: record.periodName,
      coverageStart: this.parseCoverageDate(record.coverageStart),
      coverageEnd: this.parseCoverageDate(record.coverageEnd),
      bankTxnId: extractBankTxnIdFromPaymentResponse(record.response),
    };
  }

  async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(paymentTransaction)
      .where(
        and(
          eq(paymentTransaction.transactionId, id),
          eq(paymentTransaction.isDeleted, 0),
        ),
      );

    if (!record) {
      throw new NotFoundException(
        `Payment transaction with id ${id} not found`,
      );
    }

    return record;
  }

  async update(id: number, dto: UpdatePaymentTransactionDto) {
    await this.findOne(id);

    if (dto.userId !== undefined) {
      await this.userService.findOne(dto.userId);
    }

    if (dto.sportsId !== undefined) {
      await this.sportsService.findOne(dto.sportsId);
    }

    const [updated] = await this.databaseService.db
      .update(paymentTransaction)
      .set({
        ...(dto.transDate !== undefined && {
          transDate: new Date(dto.transDate),
        }),
        ...(dto.userId !== undefined && { userId: dto.userId }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.response !== undefined && { response: dto.response }),
        ...(dto.sportsId !== undefined && { sportsId: dto.sportsId }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        ...(dto.createdBy !== undefined && { createdBy: dto.createdBy }),
        ...(dto.modifiedBy !== undefined && { modifiedBy: dto.modifiedBy }),
        modifiedOn: new Date(),
      })
      .where(eq(paymentTransaction.transactionId, id))
      .returning();

    return updated;
  }

  async remove(id: number, deletedBy?: number) {
    await this.findOne(id);

    await assertNoReferences(
      this.databaseService.db,
      [
        {
          table: enrollment,
          column: enrollment.transactionId,
          value: id,
          label: 'enrollments',
        },
        {
          table: bookings,
          column: bookings.transactionId,
          value: id,
          label: 'bookings',
        },
      ],
      'Cannot delete this payment transaction because it is linked to other records.',
    );

    const [deleted] = await this.databaseService.db
      .update(paymentTransaction)
      .set({
        isDeleted: 1,
        deletedBy: deletedBy ?? null,
        deletedOn: new Date(),
        modifiedOn: new Date(),
      })
      .where(eq(paymentTransaction.transactionId, id))
      .returning();

    return deleted;
  }
}
