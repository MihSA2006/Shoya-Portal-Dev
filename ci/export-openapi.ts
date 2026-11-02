/**
 * À copier dans chaque projet NestJS : scripts/export-openapi.ts
 * Génère openapi.json sans démarrer le serveur (app.init n'est pas appelé, donc pas de connexion à la base dans onModuleInit).
 * Prérequis : npm i @nestjs/swagger
 */
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { writeFileSync } from 'fs';
import { AppModule } from '../src/app.module';

async function main() {
  const app = await NestFactory.create(AppModule, { logger: false });
  const config = new DocumentBuilder().setTitle(process.env.npm_package_name ?? 'API').addBearerAuth().build();
  const doc = SwaggerModule.createDocument(app, config);
  writeFileSync('openapi.json', JSON.stringify(doc, null, 2));
  console.log(`openapi.json : ${Object.keys(doc.paths).length} chemins`);
  await app.close();
}
main();
