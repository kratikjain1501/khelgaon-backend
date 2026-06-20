import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly databaseService: DatabaseService) {}

  @Get()
  @ApiOperation({ summary: 'Health check with database connectivity' })
  async check() {
    await this.databaseService.db.execute(sql`SELECT 1`);

    return {
      status: 'ok',
      database: 'connected',
    };
  }
}
