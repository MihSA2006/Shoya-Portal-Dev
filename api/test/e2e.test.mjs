// Tests de bout en bout de l'API.
// Lance un serveur sur une base SQLite jetable (aucun MySQL requis) :
//   npm run build && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { authenticator } = require('otplib');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3199;
const BASE = `http://localhost:${PORT}/api`;
const env = {
  ...process.env,
  DATABASE_URL: 'file:./.test/e2e.db',
  JWT_SECRET: 'e2e-secret-e2e-secret-e2e-secret-e2e-secret',
  REQUIRE_2FA: 'true',
  GITHUB_WEBHOOK_SECRET: 'whsec_e2e',
  PORT: String(PORT),
  ADMIN_EMAIL: 'kevin@shoya.mg',
  ADMIN_PASSWORD: 'Admin-E2E-Pass-1',
  SEED_DEMO: 'true',
};
let server;

async function api(method, url, { token, body, headers = {}, raw } = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

async function loginWith2fa(email, password, secret) {
  const r = await api('POST', '/auth/login', { body: { email, password } });
  if (r.data.stage === 'done') return r.data.token;
  const r2 = await api('POST', '/auth/login/2fa', { body: { tempToken: r.data.tempToken, code: authenticator.generate(secret) } });
  assert.equal(r2.status, 200, JSON.stringify(r2.data));
  return r2.data.token;
}

async function enable2fa(token) {
  const s = await api('POST', '/auth/2fa/setup', { token });
  assert.equal(s.status, 200);
  const e = await api('POST', '/auth/2fa/enable', { token, body: { code: authenticator.generate(s.data.secret) } });
  assert.equal(e.status, 200, JSON.stringify(e.data));
  return s.data.secret;
}

function github(event, payload, id) {
  const raw = JSON.stringify(payload);
  const sig = 'sha256=' + createHmac('sha256', env.GITHUB_WEBHOOK_SECRET).update(raw).digest('hex');
  return api('POST', '/integrations/github/webhook', { raw, headers: { 'X-GitHub-Event': event, 'X-GitHub-Delivery': id, 'X-Hub-Signature-256': sig } });
}

const ctx = {};

before(async () => {
  execFileSync(process.execPath, ['scripts/sqlite-ddl.mjs', '.test/e2e.db'], { cwd: root, env });
  execFileSync(process.execPath, ['node_modules/ts-node/dist/bin.js', '--transpile-only', 'prisma/seed.ts'], { cwd: root, env });
  server = spawn(process.execPath, ['dist/main.js'], { cwd: root, env, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${BASE}/health`)).ok) return; } catch { /* attente */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Le serveur ne démarre pas');
});
after(() => server?.kill());

test('connexion : mauvais mot de passe refusé', async () => {
  const r = await api('POST', '/auth/login', { body: { email: 'kevin@shoya.mg', password: 'faux' } });
  assert.equal(r.status, 401);
});

test('double authentification obligatoire avant tout accès', async () => {
  const r = await api('POST', '/auth/login', { body: { email: 'kevin@shoya.mg', password: env.ADMIN_PASSWORD } });
  assert.equal(r.data.stage, 'done');
  assert.equal(r.data.user.mustSetup2fa, true);
  const blocked = await api('GET', '/projects', { token: r.data.token });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.code, 'SETUP_2FA');
  ctx.adminSecret = await enable2fa(r.data.token);
  // La connexion suivante demande le code
  const again = await api('POST', '/auth/login', { body: { email: 'kevin@shoya.mg', password: env.ADMIN_PASSWORD } });
  assert.equal(again.data.stage, '2fa');
  const bad = await api('POST', '/auth/login/2fa', { body: { tempToken: again.data.tempToken, code: '000000' } });
  assert.equal(bad.status, 401);
  ctx.admin = await loginWith2fa('kevin@shoya.mg', env.ADMIN_PASSWORD, ctx.adminSecret);
  assert.equal((await api('GET', '/projects', { token: ctx.admin })).status, 200);
});

test('pages protégées sans jeton', async () => {
  assert.equal((await api('GET', '/docs/tree')).status, 401);
});

test("l'admin crée un développeur ; le dev ne peut pas créer de projet", async () => {
  const u = await api('POST', '/users', { token: ctx.admin, body: { email: 'aina@shoya.mg', name: 'Aina', role: 'DEV', githubLogin: 'aina-gh' } });
  assert.equal(u.status, 201, JSON.stringify(u.data));
  ctx.devId = u.data.id;
  const login = await api('POST', '/auth/login', { body: { email: 'aina@shoya.mg', password: u.data.temporaryPassword } });
  const secret = await enable2fa(login.data.token);
  ctx.dev = await loginWith2fa('aina@shoya.mg', u.data.temporaryPassword, secret);
  const p = await api('POST', '/projects', { token: ctx.dev, body: { key: 'TEST', name: 'Test' } });
  assert.equal(p.status, 403);
});

test('projet, tâche et fiche planifiée avant le code', async () => {
  const p = await api('POST', '/projects', { token: ctx.admin, body: { key: 'WAL', name: 'Wallet Shoya', githubRepo: 'Shoya-labs/wallet-api', baseUrls: { production: 'https://api.shoya.mg' } } });
  assert.equal(p.status, 201, JSON.stringify(p.data));
  ctx.project = p.data;
  const sec = await api('POST', `/projects/${p.data.id}/sections`, { token: ctx.admin, body: { name: 'Retraits' } });
  ctx.sectionId = sec.data.id;
  const t = await api('POST', '/tasks', { token: ctx.admin, body: { projectId: p.data.id, title: 'Retrait crypto', assigneeId: ctx.devId } });
  assert.equal(t.data.code, 'WAL-1');
  const e = await api('POST', '/endpoints', { token: ctx.dev, body: { sectionId: ctx.sectionId, method: 'POST', path: '/v1/withdrawals', title: 'Créer un retrait crypto', taskIds: [t.data.id] } });
  assert.equal(e.status, 201, JSON.stringify(e.data));
  assert.equal(e.data.status, 'PLANNED');
  assert.equal(e.data.owner.id, ctx.devId);
  ctx.endpointId = e.data.id;
});

test('les sous-tâches sont persistées avec une description facultative', async () => {
  const acceptanceCriteria = [
    { id: 'check-1', text: 'Tester le retrait', description: null, done: false, autoChecked: false },
    { id: 'check-2', text: 'Vérifier le solde', description: 'Inclure les frais', done: true, autoChecked: false },
  ];
  const saved = await api('PATCH', '/tasks/WAL-1/subtasks', {
    token: ctx.dev,
    body: { acceptanceCriteria },
  });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  assert.deepEqual(
    saved.data.acceptanceCriteria.map(({ id, text, description, done, autoChecked, order }) => (
      { id, text, description, done, autoChecked, order }
    )),
    acceptanceCriteria.map((item, order) => ({ ...item, order }))
  );

  const invalid = await api('PATCH', '/tasks/WAL-1/subtasks', {
    token: ctx.dev,
    body: { acceptanceCriteria: [{ text: '', description: null }] },
  });
  assert.equal(invalid.status, 400);
});

test('les exemples : JSON invalide et secrets refusés', async () => {
  const bad = await api('PUT', `/endpoints/${ctx.endpointId}/examples`, { token: ctx.dev, body: { examples: [{ kind: 'REQUEST', body: '{ pas du json' }] } });
  assert.equal(bad.status, 400);
  const secret = await api('PUT', `/endpoints/${ctx.endpointId}/examples`, { token: ctx.dev, body: { examples: [{ kind: 'REQUEST', body: JSON.stringify({ api_key: 'sk_live_51HxQabcdefghijklmnop', amount: 1 }) }] } });
  assert.equal(secret.status, 400);
  assert.match(secret.data.message, /sensibles/);
  const card = await api('PUT', `/endpoints/${ctx.endpointId}/examples`, { token: ctx.dev, body: { examples: [{ kind: 'REQUEST', body: JSON.stringify({ card: '4111 1111 1111 1111' }) }] } });
  assert.equal(card.status, 400);
  const ok = await api('PUT', `/endpoints/${ctx.endpointId}/examples`, {
    token: ctx.dev,
    body: { examples: [
      { kind: 'REQUEST', body: JSON.stringify({ asset: 'USDT', amount: '25.5', address: 'TXexempleAdresseFictive', api_key: 'VOTRE_CLE' }) },
      { kind: 'RESPONSE_SUCCESS', httpStatus: 201, body: '{"id":"wd_1","status":"pending"}' },
      { kind: 'RESPONSE_ERROR', httpStatus: 422, body: '{"error":"INSUFFICIENT_BALANCE"}' },
    ] },
  });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.equal(ok.data.completeness, 80); // il manque la description
});

test('paramètres déduits d’un JSON et arborescence', async () => {
  const p = await api('POST', '/endpoints/tools/params-from-json', { token: ctx.dev, body: { json: '{"asset":"USDT","amount":25.5,"meta":{"note":"x"}}', location: 'BODY' } });
  assert.equal(p.status, 200);
  assert.deepEqual(p.data.map((x) => x.type), ['string', 'number', 'object']);
  const saved = await api('PUT', `/endpoints/${ctx.endpointId}/params`, { token: ctx.dev, body: { params: p.data } });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  assert.equal(saved.data.params.find((x) => x.name === 'meta').children[0].name, 'note');
  const d = await api('PATCH', `/endpoints/${ctx.endpointId}`, { token: ctx.dev, body: { description: 'Crée une demande de retrait de crypto-monnaie vers une adresse externe.' } });
  assert.equal(d.data.completeness, 100);
});

test("un autre dev ne peut pas modifier la fiche d'Aina", async () => {
  const u = await api('POST', '/users', { token: ctx.admin, body: { email: 'other@shoya.mg', name: 'Autre', role: 'DEV' } });
  const login = await api('POST', '/auth/login', { body: { email: 'other@shoya.mg', password: u.data.temporaryPassword } });
  const secret = await enable2fa(login.data.token);
  const other = await loginWith2fa('other@shoya.mg', u.data.temporaryPassword, secret);
  const r = await api('PATCH', `/endpoints/${ctx.endpointId}`, { token: other, body: { title: 'piraté' } });
  assert.equal(r.status, 403);
});

test('GitHub : signature vérifiée, branche → en développement', async () => {
  const forged = await api('POST', '/integrations/github/webhook', { raw: '{}', headers: { 'X-GitHub-Event': 'create', 'X-Hub-Signature-256': 'sha256=00' } });
  assert.equal(forged.status, 401);
  const repo = { full_name: 'Shoya-labs/wallet-api' };
  const r = await github('create', { ref: 'WAL-1-retrait-crypto', ref_type: 'branch', repository: repo, sender: { login: 'aina-gh' } }, 'd1');
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const dup = await github('create', { ref: 'WAL-1-retrait-crypto', ref_type: 'branch', repository: repo, sender: { login: 'aina-gh' } }, 'd1');
  assert.equal(dup.data.duplicate, true);
  const t = await api('GET', '/tasks/WAL-1', { token: ctx.admin });
  assert.equal(t.data.status, 'IN_DEV');
  assert.equal(t.data.endpoints[0].endpoint.status, 'IN_DEV');
});

test('GitHub : PR ouverte → en test, fusionnée → code fusionné', async () => {
  const repo = { full_name: 'Shoya-labs/wallet-api' };
  const pr = { number: 7, html_url: 'https://github.com/Shoya-labs/wallet-api/pull/7', head: { ref: 'WAL-1-retrait-crypto' }, draft: false, merged: false };
  await github('pull_request', { action: 'opened', pull_request: pr, repository: repo, sender: { login: 'aina-gh' } }, 'd2');
  let t = await api('GET', '/tasks/WAL-1', { token: ctx.admin });
  assert.equal(t.data.status, 'IN_TEST');
  assert.equal(t.data.endpoints[0].endpoint.status, 'IN_TEST');
  assert.deepEqual(t.data.acceptanceCriteria.map((item) => [item.done, item.autoChecked]), [[true, true], [true, true]]);

  const manuallyUnchecked = t.data.acceptanceCriteria.map((item, index) => (
    index === 0 ? { ...item, done: false, autoChecked: false } : item
  ));
  await api('PATCH', '/tasks/WAL-1/subtasks', { token: ctx.dev, body: { acceptanceCriteria: manuallyUnchecked } });
  t = await api('GET', '/tasks/WAL-1', { token: ctx.admin });
  assert.equal(t.data.acceptanceCriteria[0].done, false);
  assert.equal(t.data.acceptanceCriteria[0].autoChecked, false);

  await github('pull_request', { action: 'closed', pull_request: { ...pr, merged: true }, repository: repo, sender: { login: 'aina-gh' } }, 'd3');
  t = await api('GET', '/tasks/WAL-1', { token: ctx.admin });
  assert.equal(t.data.status, 'MERGED');
});

test('contrôle du nom de branche (GitHub Actions)', async () => {
  const h = { 'X-Project-Token': ctx.project.apiToken };
  assert.equal((await api('GET', '/integrations/branch-check?branch=WAL-1-retrait', { headers: h })).status, 200);
  assert.equal((await api('GET', '/integrations/branch-check?branch=fix-bug', { headers: h })).status, 422);
  assert.equal((await api('GET', '/integrations/branch-check?branch=WAL-99-x', { headers: h })).status, 422);
  assert.equal((await api('GET', '/integrations/branch-check?branch=WAL-1-x', { headers: { 'X-Project-Token': 'faux' } })).status, 401);
});

test('import Swagger en production : en production, écarts et endpoint non planifié', async () => {
  const doc = {
    openapi: '3.0.0',
    paths: {
      '/v1/withdrawals': {
        post: {
          tags: ['Retraits'], summary: 'Créer un retrait',
          requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Withdraw' } } } },
          responses: { 201: { description: 'ok', content: { 'application/json': { schema: { type: 'object', properties: { id: { type: 'string' } } } } } } },
        },
      },
      '/v1/fees': {
        get: { tags: ['Frais'], summary: 'Lister les frais', parameters: [{ name: 'asset', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'ok' } } },
        post: {
          tags: ['Frais'],
          summary: 'Créer des frais',
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    currency: { type: 'string', example: 'MGA' },
                    amount: { type: 'number', example: 250 },
                  },
                },
              },
            },
          },
          responses: {
            201: {
              description: 'created',
              content: {
                'application/json': {
                  schema: { type: 'object', properties: { id: { type: 'string', example: 'fee_01' } } },
                },
              },
            },
          },
        },
      },
    },
    components: { schemas: { Withdraw: { type: 'object', required: ['asset', 'amount', 'network'], properties: { asset: { type: 'string' }, amount: { type: 'number' }, network: { type: 'string', enum: ['TRC20', 'ERC20'] }, meta: { type: 'object', properties: { note: { type: 'string' } } } } } } },
  };
  const r = await api('POST', '/integrations/openapi?commit=abc123', { headers: { 'X-Project-Token': ctx.project.apiToken }, body: doc });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.added, ['GET /v1/fees', 'POST /v1/fees']);
  assert.equal(r.data.changed.length, 1);
  assert.ok(r.data.changed[0].diff.added.includes('BODY:network'));
  const e = await api('GET', `/endpoints/${ctx.endpointId}`, { token: ctx.admin });
  assert.equal(e.data.status, 'IN_PROD');
  assert.ok(e.data.prodAt);
  const net = e.data.params.find((p) => p.name === 'network');
  assert.equal(net.constraints, 'valeurs : TRC20, ERC20');
  const imported = await api('GET', `/endpoints?projectId=${ctx.project.id}`, { token: ctx.admin });
  const fees = imported.data.find((endpoint) => endpoint.method === 'POST' && endpoint.path === '/v1/fees');
  assert.deepEqual(JSON.parse(fees.examples.find((example) => example.kind === 'REQUEST').body), { currency: 'MGA', amount: 250 });
  assert.deepEqual(JSON.parse(fees.examples.find((example) => example.kind === 'RESPONSE_SUCCESS').body), { id: 'fee_01' });
  await api('PUT', `/endpoints/${fees.id}/examples`, {
    token: ctx.admin,
    body: { examples: [
      { kind: 'REQUEST', body: '{}' },
      { kind: 'RESPONSE_SUCCESS', httpStatus: 201, body: '{}' },
    ] },
  });
  await api('POST', '/integrations/openapi?commit=def456', { headers: { 'X-Project-Token': ctx.project.apiToken }, body: doc });
  const refreshedFees = await api('GET', `/endpoints/${fees.id}`, { token: ctx.admin });
  assert.deepEqual(JSON.parse(refreshedFees.data.examples.find((example) => example.kind === 'REQUEST').body), { currency: 'MGA', amount: 250 });
  assert.deepEqual(JSON.parse(refreshedFees.data.examples.find((example) => example.kind === 'RESPONSE_SUCCESS').body), { id: 'fee_01' });
  const dash = await api('GET', '/dashboard', { token: ctx.admin });
  const kinds = dash.data.alerts.filter((a) => a.projectId === ctx.project.id).map((a) => a.kind);
  assert.ok(kinds.includes('undocumented'));
  assert.ok(kinds.includes('unplanned'));
});

test('relecture, publication → Documenté, tâche Terminée', async () => {
  const sub = await api('POST', `/endpoints/${ctx.endpointId}/submit`, { token: ctx.dev });
  assert.equal(sub.data.reviewState, 'IN_REVIEW');
  const devPublish = await api('POST', `/endpoints/${ctx.endpointId}/publish`, { token: ctx.dev, body: {} });
  assert.equal(devPublish.status, 403);
  const pub = await api('POST', `/endpoints/${ctx.endpointId}/publish`, { token: ctx.admin, body: { summary: 'Première version' } });
  assert.equal(pub.status, 200, JSON.stringify(pub.data));
  assert.equal(pub.data.status, 'DOCUMENTED');
  const t = await api('GET', '/tasks/WAL-1', { token: ctx.admin });
  assert.equal(t.data.status, 'DONE');
  const v = await api('GET', `/endpoints/${ctx.endpointId}/versions`, { token: ctx.admin });
  assert.equal(v.data.length, 1);
  const log = await api('GET', `/docs/changelog?projectId=${ctx.project.id}`, { token: ctx.admin });
  assert.equal(log.data[0].summary, 'Première version');
  // Une modification repasse la fiche en brouillon
  const edit = await api('PATCH', `/endpoints/${ctx.endpointId}`, { token: ctx.dev, body: { notes: 'Limite : 5 retraits par heure.' } });
  assert.equal(edit.data.reviewState, 'DRAFT');
  assert.equal(edit.data.status, 'IN_PROD');
});

test('recherche et arborescence de la doc', async () => {
  const s = await api('GET', '/docs/search?q=withdraw', { token: ctx.dev });
  assert.ok(s.data.endpoints.length >= 1);
  const tree = await api('GET', '/docs/tree', { token: ctx.dev });
  assert.ok(tree.data.some((p) => p.key === 'WAL'));
});

test('absences : demande, validation, visibles au tableau de bord', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const r = await api('POST', '/absences', { token: ctx.dev, body: { type: 'MALADIE', startDate: today, endDate: today, reason: 'Fièvre' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(r.data.status, 'PENDING');
  const overlap = await api('POST', '/absences', { token: ctx.dev, body: { type: 'CONGE', startDate: today } });
  assert.equal(overlap.status, 400);
  const selfReview = await api('POST', `/absences/${r.data.id}/review`, { token: ctx.dev, body: { decision: 'APPROVED' } });
  assert.equal(selfReview.status, 403);
  const ok = await api('POST', `/absences/${r.data.id}/review`, { token: ctx.admin, body: { decision: 'APPROVED' } });
  assert.equal(ok.data.status, 'APPROVED');
  const dash = await api('GET', '/dashboard', { token: ctx.admin });
  const aina = dash.data.people.find((p) => p.id === ctx.devId);
  assert.equal(aina.absent.label, 'Maladie');
  const csv = await api('GET', '/absences/export', { token: ctx.admin });
  assert.match(csv.data, /Aina/);
});

test('les données de démo déclenchent l’alerte d’inactivité', async () => {
  const dash = await api('GET', '/dashboard', { token: ctx.admin });
  assert.ok(dash.data.alerts.some((a) => a.kind === 'inactive' && a.taskCode === 'NOVA-2'));
  assert.ok(dash.data.cycle.tasks >= 3);
  assert.equal(dash.data.weekly.length, 8);
});

test('import CSV Notion', async () => {
  const csv = 'Name,Status,Assign\n"Écran KYC, étape 2",In progress,Aina\nAncienne tâche,Done,\nCorriger le change,Not started,inconnu\n';
  const r = await api('POST', '/tasks/import', { token: ctx.admin, body: { projectId: ctx.project.id, csv } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data, { created: 2, skipped: 1 });
  const t = await api('GET', `/tasks?projectId=${ctx.project.id}`, { token: ctx.admin });
  const kyc = t.data.find((x) => x.title === 'Écran KYC, étape 2');
  assert.equal(kyc.status, 'IN_DEV');
  assert.equal(kyc.assignee.id, ctx.devId);
});

test('journal d’audit réservé et rôles', async () => {
  const a = await api('GET', '/activity?audit=1&type=audit.', { token: ctx.admin });
  assert.ok(a.data.some((x) => x.type === 'audit.user_created'));
  const devAudit = await api('GET', '/activity?audit=1&type=audit.', { token: ctx.dev });
  assert.equal(devAudit.data.length, 0);
  const set = await api('PUT', '/settings', { token: ctx.dev, body: { prStaleDays: 5 } });
  assert.equal(set.status, 403);
});

test('RBAC : synchronisation des actions au démarrage', async () => {
  const r = await api('GET', '/actions', { token: ctx.admin });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(r.data.total > 0, 'Des actions doivent être enregistrées au démarrage');
  assert.ok(typeof r.data.modules === 'object', 'Les actions doivent être groupées par module');
});

test('RBAC : liste des rôles avec leurs permissions', async () => {
  const r = await api('GET', '/roles', { token: ctx.admin });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(Array.isArray(r.data), 'La réponse doit être un tableau de rôles');
  const adminRole = r.data.find((x) => x.role === 'ADMIN');
  assert.ok(adminRole, 'Le rôle ADMIN doit être présent');
  assert.ok(adminRole.actions.length > 0, "L'ADMIN doit avoir des permissions assignées");
});

test("RBAC : attribution et réinitialisation des permissions d'un rôle", async () => {
  const allActions = await api('GET', '/actions', { token: ctx.admin });
  assert.equal(allActions.status, 200);
  const firstAction = allActions.data.actions[0];
  assert.ok(firstAction, 'Il doit y avoir au moins une action disponible');

  const set = await api('POST', '/roles/LEAD/permissions', {
    token: ctx.admin,
    body: { actions: [firstAction.code] },
  });
  assert.equal(set.status, 201, JSON.stringify(set.data));
  assert.deepEqual(set.data.actions, [firstAction.code]);

  const check = await api('GET', '/roles/LEAD/permissions', { token: ctx.admin });
  assert.equal(check.status, 200);
  assert.ok(check.data.actions.includes(firstAction.code));

  const reset = await api('POST', '/roles/LEAD/permissions', { token: ctx.admin, body: { actions: [] } });
  assert.equal(reset.status, 201, JSON.stringify(reset.data));
  assert.deepEqual(reset.data.actions, []);
});

test("RBAC : un non-admin ne peut pas gérer les permissions", async () => {
  const r = await api('GET', '/roles', { token: ctx.dev });
  assert.equal(r.status, 403);
  const r2 = await api('POST', '/roles/DEV/permissions', { token: ctx.dev, body: { actions: [] } });
  assert.equal(r2.status, 403);
});

test('RBAC : le token JWT contient les permissions du rôle', async () => {
  const me = await api('GET', '/auth/me', { token: ctx.admin });
  assert.equal(me.status, 200);
  assert.ok(Array.isArray(me.data.permissions), 'Le profil doit exposer les permissions');
  assert.ok(me.data.permissions.length > 0, "L'admin doit avoir des permissions dans son profil");
});

test('RBAC : action inexistante renvoie 404', async () => {
  const r = await api('POST', '/roles/LEAD/permissions', {
    token: ctx.admin,
    body: { actions: ['inexistant.code.qui.nexiste.pas'] },
  });
  assert.equal(r.status, 404, JSON.stringify(r.data));
});
