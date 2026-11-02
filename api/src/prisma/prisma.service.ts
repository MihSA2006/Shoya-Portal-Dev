import { Global, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '../generated/prisma/client';

function createAdapter(url: string) {
  if (url.startsWith('file:')) {
    // SQLite : réservé aux tests automatisés (voir scripts/sqlite-ddl.mjs)
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { PrismaBetterSqlite3 } = require('@prisma/adapter-better-sqlite3');
    return new PrismaBetterSqlite3({ url });
  }
  // MySQL / MariaDB : DATABASE_URL="mysql://user:motdepasse@hote:3306/base"
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { PrismaMariaDb } = require('@prisma/adapter-mariadb');
  const u = new URL(url);
  return new PrismaMariaDb({
    host: u.hostname,
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, ''),
    connectionLimit: Number(process.env.DB_POOL_SIZE ?? 10),
    allowPublicKeyRetrieval: true,
  });
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL manquant (voir .env.example)');
    super({ adapter: createAdapter(url) });
  }
  async onModuleInit() {
    await this.$connect();
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
