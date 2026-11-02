// Outil de TEST uniquement : crée les tables SQLite à partir de prisma/schema.prisma,
// pour lancer l'API et ses tests sans serveur MySQL ni moteur de migration Prisma.
// En production, utilisez `npx prisma migrate deploy` sur MySQL.
import fs from 'fs';
import Database from 'better-sqlite3';

const file = process.argv[2] ?? '.test/test.db';
const src = fs.readFileSync(new URL('../prisma/schema.prisma', import.meta.url), 'utf8');

const enums = new Set([...src.matchAll(/^enum\s+(\w+)/gm)].map((m) => m[1]));
const models = [...src.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)].map((m) => ({ name: m[1], body: m[2] }));
const modelNames = new Set(models.map((m) => m.name));
const sqlType = { Int: 'INTEGER', String: 'TEXT', Boolean: 'BOOLEAN', DateTime: 'DATETIME', Json: 'TEXT' };

const stmts = [];
for (const m of models) {
  const cols = [];
  const constraints = [];
  for (const raw of m.body.split('\n')) {
    const line = raw.replace(/\/\/.*$/, '').trim();
    if (!line) continue;
    if (line.startsWith('@@id')) {
      const f = line.match(/\[([^\]]+)\]/)[1].split(',').map((s) => `"${s.trim()}"`);
      constraints.push(`PRIMARY KEY (${f.join(', ')})`);
      continue;
    }
    if (line.startsWith('@@unique')) {
      const f = line.match(/\[([^\]]+)\]/)[1].split(',').map((s) => `"${s.trim()}"`);
      constraints.push(`UNIQUE (${f.join(', ')})`);
      continue;
    }
    if (line.startsWith('@@')) continue;
    const [name, typeRaw, ...rest] = line.split(/\s+/);
    const attrs = rest.join(' ');
    const base = typeRaw.replace(/[?\[\]]/g, '');
    if (modelNames.has(base)) {
      const rel = attrs.match(/fields:\s*\[([^\]]+)\],\s*references:\s*\[([^\]]+)\]/);
      if (rel) {
        const od = attrs.match(/onDelete:\s*(\w+)/)?.[1];
        const action = { Cascade: 'CASCADE', SetNull: 'SET NULL', Restrict: 'RESTRICT' }[od] ?? 'RESTRICT';
        constraints.push(`FOREIGN KEY ("${rel[1].trim()}") REFERENCES "${base}"("${rel[2].trim()}") ON DELETE ${action} ON UPDATE CASCADE`);
      }
      continue;
    }
    const type = enums.has(base) ? 'TEXT' : sqlType[base];
    if (!type) throw new Error(`type inconnu ${base}`);
    let col = `"${name}" ${type}`;
    if (attrs.includes('@id')) col += attrs.includes('autoincrement()') ? ' PRIMARY KEY AUTOINCREMENT' : ' PRIMARY KEY';
    if (!typeRaw.endsWith('?') && !attrs.includes('@id')) col += ' NOT NULL';
    if (attrs.includes('@unique')) col += ' UNIQUE';
    const def = attrs.match(/@default\(([^()]*(\(\))?)\)/)?.[1];
    if (def && !def.includes('(')) {
      if (def === 'true' || def === 'false') col += ` DEFAULT ${def === 'true' ? 1 : 0}`;
      else if (/^-?\d+$/.test(def)) col += ` DEFAULT ${def}`;
      else if (def.startsWith('"')) col += ` DEFAULT '${def.slice(1, -1)}'`;
      else col += ` DEFAULT '${def}'`; // valeur d'enum
    }
    cols.push(col);
  }
  stmts.push(`CREATE TABLE "${m.name}" (\n  ${[...cols, ...constraints].join(',\n  ')}\n);`);
}

fs.rmSync(file, { force: true });
const db = new Database(file);
db.exec(stmts.join('\n'));
db.close();
console.log(`Base de test créée : ${file} (${models.length} tables)`);
