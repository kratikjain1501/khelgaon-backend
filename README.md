# Khelgaon API

NestJS + Drizzle + PostgreSQL. See [monorepo README](../README.md) and [docs/deploy.md](../docs/deploy.md).

```bash
cp .env.example .env
docker compose up -d
npm ci
npm run db:migrate:run
npm run start:dev
```

API: `http://localhost:3000/api` (Swagger: `/api/docs` in non-production).