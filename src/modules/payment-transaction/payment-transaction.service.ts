import { Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { assertNoReferences } from '../../common/utils/reference-guard.util';
import { DatabaseService } from '../../database/database.service';
import { bookings, enrollment, paymentTransaction } from '../../database/schema';
import { SportsService } from '../sports/sports.service';
import { UserService } from '../user/user.service';
import { CreatePaymentTransactionDto } from './dto/create-payment-transaction.dto';
import { UpdatePaymentTransactionDto } from './dto/update-payment-transaction.dto';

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

  async findAll() {
    return this.databaseService.db
      .select()
      .from(paymentTransaction)
      .where(eq(paymentTransaction.isDeleted, 0));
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
