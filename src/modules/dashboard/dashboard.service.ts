import { Injectable } from '@nestjs/common';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { WORKFLOW_ACTION_NAMES } from '../../common/constants/workflow-action.constants';
import { DatabaseService } from '../../database/database.service';
import {
  bookingSport,
  bookings,
  enrollment,
  feePeriod,
  sports,
  user,
  workflowAction,
} from '../../database/schema';
import { WorkflowActionService } from '../workflow-action/workflow-action.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly workflowActionService: WorkflowActionService,
  ) {}

  async getAdminStats() {
    const actionIds =
      await this.workflowActionService.resolveBookingWorkflowActionIds();

    const countRows = await Promise.all([
      this.databaseService.db
        .select({ total: count() })
        .from(enrollment)
        .where(eq(enrollment.isDeleted, 0)),
      this.databaseService.db
        .select({ total: count() })
        .from(enrollment)
        .where(
          and(eq(enrollment.isDeleted, 0), eq(enrollment.isActive, 1)),
        ),
      this.databaseService.db.select({ total: count() }).from(bookings),
      this.databaseService.db
        .select({ total: count() })
        .from(bookings)
        .where(eq(bookings.status, actionIds.forwardForApprovalId)),
      this.databaseService.db
        .select({ total: count() })
        .from(bookings)
        .where(eq(bookings.status, actionIds.approvedId)),
      this.databaseService.db
        .select({ total: count() })
        .from(bookings)
        .where(eq(bookings.status, actionIds.rejectedId)),
      this.databaseService.db
        .select({ total: count() })
        .from(user)
        .where(eq(user.isDeleted, 0)),
      this.databaseService.db
        .select({ total: count() })
        .from(sports)
        .where(eq(sports.isDeleted, 0)),
      this.databaseService.db
        .select({ total: count() })
        .from(bookingSport)
        .where(eq(bookingSport.isDeleted, 0)),
    ]);

    const [
      totalEnrollments,
      activeEnrollments,
      totalBookings,
      pendingBookings,
      approvedBookings,
      rejectedBookings,
      totalUsers,
      totalSports,
      totalBookingSports,
    ] = countRows.map((rows) => Number(rows[0]?.total ?? 0));

    const inactiveEnrollments = totalEnrollments - activeEnrollments;

    const [revenueRow] = await this.databaseService.db
      .select({
        total: sql<string>`COALESCE(SUM(${bookings.totalFee}), 0)`,
      })
      .from(bookings)
      .where(eq(bookings.status, actionIds.approvedId));

    const approvedRevenue = Number(revenueRow?.total ?? 0);

    const recentBookings = await this.databaseService.db
      .select({
        bookingId: bookings.bookingId,
        studentName: bookings.studentName,
        mobileNo: bookings.mobileNo,
        bookingDate: bookings.bookingDate,
        sportsName: bookingSport.sportsName,
        statusName: workflowAction.name,
        totalFee: bookings.totalFee,
      })
      .from(bookings)
      .leftJoin(bookingSport, eq(bookings.sportsId, bookingSport.sportsId))
      .leftJoin(workflowAction, eq(bookings.status, workflowAction.id))
      .orderBy(desc(bookings.createdOn), desc(bookings.bookingId))
      .limit(6);

    const recentEnrollments = await this.databaseService.db
      .select({
        enrollmentId: enrollment.enrollmentId,
        studentName: enrollment.studentName,
        mobileNo: enrollment.mobileNo,
        sportsName: sports.sportsName,
        periodName: feePeriod.periodName,
        startDate: enrollment.startDate,
        endDate: enrollment.endDate,
        isActive: enrollment.isActive,
        totalFee: enrollment.totalFee,
      })
      .from(enrollment)
      .leftJoin(sports, eq(enrollment.sportsId, sports.sportsId))
      .leftJoin(feePeriod, eq(enrollment.periodId, feePeriod.periodId))
      .where(eq(enrollment.isDeleted, 0))
      .orderBy(desc(enrollment.createdOn), desc(enrollment.enrollmentId))
      .limit(5);

    let databaseStatus = 'connected';

    try {
      await this.databaseService.db.execute(sql`SELECT 1`);
    } catch {
      databaseStatus = 'disconnected';
    }

    return {
      totals: {
        enrollments: totalEnrollments,
        activeEnrollments,
        inactiveEnrollments,
        bookings: totalBookings,
        pendingBookings,
        approvedBookings,
        rejectedBookings,
        users: totalUsers,
        sports: totalSports,
        bookingSports: totalBookingSports,
        approvedRevenue,
      },
      bookingStatusBreakdown: [
        {
          label: WORKFLOW_ACTION_NAMES.FORWARD_FOR_APPROVAL,
          count: pendingBookings,
          tone: 'pending',
        },
        {
          label: WORKFLOW_ACTION_NAMES.APPROVED,
          count: approvedBookings,
          tone: 'approved',
        },
        {
          label: WORKFLOW_ACTION_NAMES.REJECTED,
          count: rejectedBookings,
          tone: 'rejected',
        },
      ],
      recentBookings: recentBookings.map((record) => ({
        bookingId: record.bookingId,
        studentName: record.studentName,
        mobileNo: record.mobileNo,
        bookingDate: record.bookingDate,
        sportsName: record.sportsName ?? null,
        statusName:
          record.statusName ?? WORKFLOW_ACTION_NAMES.FORWARD_FOR_APPROVAL,
        totalFee: record.totalFee ?? null,
      })),
      recentEnrollments: recentEnrollments.map((record) => ({
        enrollmentId: record.enrollmentId,
        studentName: record.studentName,
        mobileNo: record.mobileNo,
        sportsName: record.sportsName ?? null,
        periodName: record.periodName ?? null,
        startDate: record.startDate,
        endDate: record.endDate,
        isActive: record.isActive,
        totalFee: record.totalFee ?? null,
      })),
      system: {
        apiStatus: 'ok',
        database: databaseStatus,
      },
    };
  }
}
