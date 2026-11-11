/**
 * Initialisation : crée le compte admin, et en option des données de démonstration.
 *   npm run seed                → compte admin seulement
 *   SEED_DEMO=true npm run seed → + un projet d'exemple complet
 */
import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { PrismaService } from '../src/prisma/prisma.service';

const prisma = new PrismaService();

async function getOrCreateRole(code: string, label: string) {
  let r = await prisma.role.findFirst({ where: { code } });
  if (!r) {
    r = await prisma.role.create({
      data: {
        code,
        label,
        system: true,
        locked: code === 'SUPER_ADMIN',
      },
    });
  }
  return r;
}

async function main() {
  const adminRole = await getOrCreateRole('ADMIN', 'Admin');
  const devRole = await getOrCreateRole('DEV', 'Développeur');
  const docRole = await getOrCreateRole('DOC', 'Responsable Doc');
  const leadRole = await getOrCreateRole('LEAD', 'Lead Démo');

  const email = (process.env.ADMIN_EMAIL ?? 'admin@shoya.local').toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? randomBytes(9).toString('base64url');
  let admin = await prisma.user.findUnique({ where: { email } });
  if (!admin) {
    admin = await prisma.user.create({ data: { email, name: process.env.ADMIN_NAME ?? 'Kevin', roleId: adminRole.id, passwordHash: await bcrypt.hash(password, 11) } });
    console.log(`Compte admin créé : ${email} / ${password}`);
    console.log('→ Changez ce mot de passe et activez la double authentification à la première connexion.');
  } else {
    console.log(`Le compte admin ${email} existe déjà.`);
  }

  if (process.env.SEED_DEMO !== 'true') return;
  if (await prisma.project.findUnique({ where: { key: 'NOVA' } })) {
    console.log('Données de démonstration déjà présentes.');
    return;
  }
  const hash = await bcrypt.hash('Demo-mot-de-passe-1', 11);
  const rado = await prisma.user.create({ data: { email: 'dev1@shoya.local', name: 'Dev Démo', roleId: devRole.id, githubLogin: 'dev-demo', passwordHash: hash } });
  const doc = await prisma.user.create({ data: { email: 'doc@shoya.local', name: 'Responsable Doc', roleId: docRole.id, passwordHash: hash } });
  await prisma.user.create({ data: { email: 'lead@shoya.local', name: 'Lead Démo', roleId: leadRole.id, passwordHash: hash } });

  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const cycle = await prisma.cycle.create({ data: { number: 1, startDate: new Date(today.getTime() - 14 * 86400000), endDate: new Date(today.getTime() + 27 * 86400000), goal: 'Wallet : retraits et historique' } });

  const p = await prisma.project.create({
    data: {
      key: 'NOVA',
      name: 'Novapay',
      description: 'Portefeuille électronique et change de devises.',
      githubRepo: 'Shoya-labs/novapay-api',
      apiToken: `spd_${randomBytes(24).toString('hex')}`,
      baseUrls: { local: 'http://localhost:3001', staging: 'https://staging-api.novapay.cloud', production: 'https://api.novapay.cloud' },
      guides: {
        create: [
          { title: 'Démarrage', order: 0, content: '# Démarrage\n\nToutes les requêtes utilisent HTTPS et renvoient du JSON.\n\n1. Demandez une clé API de test à votre lead.\n2. Appelez `GET /v1/wallet/balance` pour vérifier votre accès.\n\n> Les montants sont toujours en **centimes** (entiers).' },
          { title: 'Authentification', order: 1, content: '# Authentification\n\nAjoutez l’en-tête :\n\n```\nAuthorization: Bearer <VOTRE_JETON>\n```\n\nLe jeton expire après 1 heure. Utilisez `POST /v1/auth/refresh` pour le renouveler.' },
        ],
      },
    },
  });
  const wallet = await prisma.section.create({ data: { projectId: p.id, name: 'Wallet', order: 0 } });
  await prisma.section.create({ data: { projectId: p.id, name: 'Change', order: 1 } });

  const withdraw = await prisma.endpoint.create({
    data: {
      sectionId: wallet.id, method: 'POST', path: '/v1/wallet/withdraw', title: 'Créer un retrait', ownerId: rado.id, order: 0,
      description: 'Crée une demande de retrait du solde du portefeuille vers un compte Mobile Money. Le retrait est traité de façon asynchrone : suivez son statut avec GET /v1/wallet/withdrawals/{id}.',
      authRequired: 'Jeton utilisateur (Bearer), permission wallet:write',
      notes: 'Idempotent avec l’en-tête Idempotency-Key. Limite : 10 requêtes par minute.',
      status: 'IN_PROD', prodAt: new Date(Date.now() - 3 * 86400000), reviewState: 'IN_REVIEW', inOpenApi: true,
      params: {
        create: [
          { location: 'HEADER', name: 'Idempotency-Key', type: 'string', required: false, description: 'Identifiant unique pour éviter un double retrait', order: 0 },
          { location: 'BODY', name: 'amount', type: 'integer', required: true, constraints: '≥ 1000', description: 'Montant en centimes', order: 1 },
          { location: 'BODY', name: 'currency', type: 'string', required: true, constraints: 'valeurs : MGA, EUR, USD', order: 2 },
          { location: 'BODY', name: 'destination', type: 'object', required: true, description: 'Compte de destination', order: 3 },
          { location: 'RESPONSE', name: 'id', type: 'string', required: true, description: 'Identifiant du retrait', order: 4 },
          { location: 'RESPONSE', name: 'status', type: 'string', required: true, constraints: 'valeurs : pending, completed, failed', order: 5 },
        ],
      },
      examples: {
        create: [
          { kind: 'REQUEST', order: 0, body: JSON.stringify({ amount: 250000, currency: 'MGA', destination: { type: 'mvola', phone: '+261340000000' } }, null, 2) },
          { kind: 'RESPONSE_SUCCESS', order: 1, httpStatus: 201, body: JSON.stringify({ id: 'wd_01HXYZ', status: 'pending', amount: 250000, currency: 'MGA' }, null, 2) },
          { kind: 'RESPONSE_ERROR', order: 2, httpStatus: 422, title: 'Solde insuffisant', body: JSON.stringify({ error: 'INSUFFICIENT_BALANCE', message: 'Solde insuffisant' }, null, 2) },
        ],
      },
    },
  });
  // Paramètres imbriqués de « destination »
  const dest = await prisma.parameter.findFirst({ where: { endpointId: withdraw.id, name: 'destination' } });
  await prisma.parameter.createMany({
    data: [
      { endpointId: withdraw.id, parentId: dest!.id, location: 'BODY', name: 'type', type: 'string', required: true, constraints: 'valeurs : mvola, orange_money, airtel_money', order: 0 },
      { endpointId: withdraw.id, parentId: dest!.id, location: 'BODY', name: 'phone', type: 'string', required: true, constraints: 'format E.164', order: 1 },
    ],
  });
  const balance = await prisma.endpoint.create({
    data: {
      sectionId: wallet.id, method: 'GET', path: '/v1/wallet/balance', title: 'Consulter le solde', ownerId: rado.id, order: 1,
      description: 'Renvoie le solde disponible et le solde bloqué du portefeuille de l’utilisateur connecté, par devise.',
      authRequired: 'Jeton utilisateur (Bearer)', status: 'IN_DEV',
      params: { create: [{ location: 'QUERY', name: 'currency', type: 'string', required: false, description: 'Filtrer sur une devise', order: 0 }] },
      examples: { create: [{ kind: 'RESPONSE_SUCCESS', httpStatus: 200, order: 0, body: JSON.stringify({ balances: [{ currency: 'MGA', available: 1500000, locked: 0 }] }, null, 2) }] },
    },
  });
  await prisma.endpoint.create({ data: { sectionId: wallet.id, method: 'GET', path: '/v1/wallet/withdrawals/{id}', title: 'Suivre un retrait', order: 2, status: 'PLANNED' } });
  await prisma.errorCode.createMany({
    data: [
      { projectId: p.id, code: 'UNAUTHORIZED', message: 'Jeton manquant ou expiré', explanation: 'Renouvelez le jeton avec /v1/auth/refresh.' },
      { projectId: p.id, code: 'INSUFFICIENT_BALANCE', message: 'Solde insuffisant', endpointId: withdraw.id },
    ],
  });
  const t1 = await prisma.task.create({ data: { code: 'NOVA-1', projectId: p.id, cycleId: cycle.id, title: 'Retraits Mobile Money', assigneeId: rado.id, status: 'MERGED', branch: 'NOVA-1-retraits', prNumber: 12, lastActivity: new Date() } });
  const t2 = await prisma.task.create({ data: { code: 'NOVA-2', projectId: p.id, cycleId: cycle.id, title: 'Solde multi-devises', assigneeId: rado.id, status: 'IN_DEV', branch: 'NOVA-2-solde', lastActivity: new Date(Date.now() - 6 * 86400000) } });
  await prisma.task.create({ data: { code: 'NOVA-3', projectId: p.id, cycleId: cycle.id, title: 'Suivi des retraits', status: 'TODO' } });
  await prisma.taskEndpoint.createMany({ data: [{ taskId: t1.id, endpointId: withdraw.id }, { taskId: t2.id, endpointId: balance.id }] });
  await prisma.endpoint.update({ where: { id: withdraw.id }, data: { completeness: 100 } });
  await prisma.endpoint.update({ where: { id: balance.id }, data: { completeness: 80 } });
  await prisma.absence.create({ data: { userId: doc.id, type: 'CONGE', startDate: new Date(today.getTime() + 7 * 86400000), endDate: new Date(today.getTime() + 9 * 86400000), status: 'PENDING', reason: 'Congé annuel' } });
  console.log('Données de démonstration créées (mot de passe des comptes démo : Demo-mot-de-passe-1).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
