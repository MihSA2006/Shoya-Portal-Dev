// Outil de test uniquement : produit une copie SQLite du schéma MySQL
// (utile pour lancer l'API sans serveur MySQL, par ex. en CI).
import fs from 'fs';
const src = fs.readFileSync('prisma/schema.prisma', 'utf8');
const out = src
  .replace('provider = "mysql"', 'provider = "sqlite"')
  .replace(/\s@db\.\w+(\([^)]*\))?/g, '');
fs.mkdirSync('.test', { recursive: true });
fs.writeFileSync('.test/schema.sqlite.prisma', out.replace('output       = "../src/generated/prisma"', 'output       = "../src/generated/prisma"'));
console.log('ok');
