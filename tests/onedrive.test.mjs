import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const root = new URL('../', import.meta.url);
const source = path => readFile(new URL(path, root), 'utf8');
const moduleUrl = text => `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(text, { mode: 'transform', disableExperimentalWarning: true })).toString('base64')}`;
const coreUrl = moduleUrl(await source('app/onedrive-core.ts'));
const core = await import(coreUrl);

test('OneDrive API restricts actions to an authenticated Admin and matching origin', async () => {
  let session = null, operations = 0;
  globalThis.__odApi = {
    currentSession: async () => session,
    oneDriveSameOrigin: request => request.headers.get('Origin') === 'https://example.test',
    oneDriveStatus: async () => ({ connected: false }),
    beginOneDrive: async () => { operations++; return 'https://login.microsoftonline.com/test'; },
    disconnectOneDrive: async () => { operations++; },
    drainOneDrive: async () => { operations++; },
    retryOneDrive: async () => { operations++; },
    reorganizeOneDrive: async () => { operations++; },
    refreshReportingNow: async () => { operations++; },
    setBackupMode: async () => { operations++; },
  };
  const code = (await source('app/api/onedrive/route.ts'))
    .replace(/^import .*onedrive-server";$/m, 'const { beginOneDrive, disconnectOneDrive, drainOneDrive, oneDriveSameOrigin, oneDriveStatus, refreshReportingNow, reorganizeOneDrive, retryOneDrive, setBackupMode } = globalThis.__odApi;')
    .replace(/^import .*server-auth";$/m, 'const { currentSession } = globalThis.__odApi;');
  const api = await import(moduleUrl(code));
  const request = (origin = 'https://example.test', actionName = 'authorize') => new Request('https://example.test/api/onedrive', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: actionName }) });
  try {
    assert.equal((await api.POST(request())).status, 401);
    for (const role of ['Tehnician', 'Manager', 'Coordonator']) {
      session = { sessionId: 'session', account: { role, passwordResetRequired: false } };
      assert.equal((await api.POST(request())).status, 403);
      assert.equal((await api.POST(request('https://example.test', 'refresh-reporting'))).status, 403);
      assert.equal((await api.POST(request('https://example.test', 'reorganize'))).status, 403);
      assert.equal((await api.GET(new Request('https://example.test/api/onedrive'))).status, 403);
    }
    session.account = { role: 'Admin', passwordResetRequired: true };
    assert.equal((await api.POST(request())).status, 401);
    session.account.passwordResetRequired = false;
    assert.equal((await api.POST(request('https://evil.test'))).status, 403);
    assert.equal(operations, 0);
    const allowed = await api.POST(request());
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get('Cache-Control'), 'no-store');
    assert.equal(operations, 1);
    assert.equal((await api.POST(request('https://evil.test', 'refresh-reporting'))).status, 403);
    assert.equal((await api.POST(request('https://example.test', 'refresh-reporting'))).status, 200);
    assert.equal(operations, 2);
    assert.equal((await api.POST(request("https://evil.test", "reorganize"))).status, 403);
    assert.equal((await api.POST(request("https://example.test", "reorganize"))).status, 200);
    assert.equal(operations, 3);
  } finally { delete globalThis.__odApi; }
});

test('provider selection, fixed origin, unique safe names, and retry delays', async () => {
  assert.equal(core.validMode('both'), true);
  assert.equal(core.validMode('arbitrary'), false);
  assert.equal(core.usesGoogle('onedrive'), false);
  assert.equal(core.usesOneDrive('google'), false);
  assert.equal(core.fixedOrigin('https://example.test/'), 'https://example.test');
  for (const origin of ['http://example.test', 'https://user:password@example.test', 'https://example.test/path']) assert.throws(() => core.fixedOrigin(origin));
  const a = await core.safeName('a/b:test?.jpg', 'file-a');
  assert.doesNotMatch(a, /[\\/:?]/);
  assert.match(a, /\.jpg$/);
  assert.equal(a, await core.safeName('a/b:test?.jpg', 'file-a'));
  assert.notEqual(a, await core.safeName('a/b:test?.jpg', 'file-b'));
  assert.equal(core.retryDelay(0, '120'), 120000);
  assert.ok(core.retryDelay(4) > core.retryDelay(1));
  assert.equal(core.retryDelay(100, '99999999'), 86400000);
});

test('OneDrive server with isolated SQLite, fake Microsoft responses and fake R2', async t => {
  const db = new DatabaseSync(':memory:');
  db.exec(await source('drizzle/0005_onedrive_backup.sql'));
  db.exec(`CREATE TABLE projects(id TEXT PRIMARY KEY, client TEXT);
    CREATE TABLE project_files(id TEXT PRIMARY KEY, project_id TEXT, section TEXT, category TEXT, original_name TEXT, content_type TEXT, storage_key TEXT, geolocation TEXT, captured_at INTEGER, uploaded_by TEXT);
    CREATE TABLE project_reports(project_id TEXT, content_json TEXT);
    CREATE TABLE project_field_documentation(project_id TEXT, content_json TEXT);
    INSERT INTO projects VALUES ('RID-1', 'Test client');
    INSERT INTO project_files VALUES ('f-1','RID-1','client','grounding','photo.jpg','image/jpeg','object-1','44,26',1,'tech');`);
  const env = {};
  const raw = { prepare(sql) { let values = []; return {
    bind(...args) { values = args; return this; },
    async first() { return db.prepare(sql).get(...values) ?? null; },
    async all() { return { results: db.prepare(sql).all(...values) }; },
    async run() { return { meta: { changes: Number(db.prepare(sql).run(...values).changes) } }; },
  }; }, async batch(statements) { db.exec('BEGIN'); try { const r = []; for (const s of statements) r.push(await s.run()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
  globalThis.__od = { env, months: ['2026-10', '2026-11'], getRawDb: () => raw, getFileRow: async id => db.prepare('SELECT * FROM project_files WHERE id = ?').get(id), bucket: () => ({ get: async () => ({ body: new Blob(['photo']).stream() }) }) };
  let text = await source('app/onedrive-server.ts');
  text = text.replaceAll('await import("./reporting-server")', '({ buildReportingWorkbook: async () => new Uint8Array([80,75,3,4]), reportingMonths: async () => globalThis.__od.months })');
  text = text.replace('import { env } from "cloudflare:workers";', 'const { env } = globalThis.__od;')
    .replace('import { getRawDb } from "../db";', 'const { getRawDb } = globalThis.__od;')
    .replace('import { bucket, getFileRow } from "./project-server";', 'const { bucket, getFileRow } = globalThis.__od;')
    .replace('"./onedrive-core"', JSON.stringify(coreUrl));
  const server = await import(moduleUrl(text));
  const originalFetch = globalThis.fetch;
  let uploads = 0, tokenCalls = 0, failUpload = false, driveId = 'drive-1', onUpload;
  const legacyFilename = await core.safeName('client--photo.jpg', 'f-1');
  const items = new Map([
    ['root', { id: 'root', name: 'Root', folder: {} }],
    ['folder', { id: 'folder', name: 'Proconect B2B', parent: 'root', folder: {} }],
    ['legacy-project', { id: 'legacy-project', name: await core.safeName('RID-1', 'RID-1'), eTag: 'legacy-etag', parent: 'folder', folder: {} }],
    ['legacy-photo', { id: 'legacy-photo', name: legacyFilename, eTag: 'photo-etag', parent: 'legacy-project' }],
    ['user-file', { id: 'user-file', name: 'Personal notes.txt', parent: 'legacy-project' }],
  ]);
  let itemCounter = 0;
  const findItem = (parent, name) => [...items.values()].find(item => item.parent === parent && item.name === name);
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push(String(url));
    if (String(url).includes('/oauth2/v2.0/token')) {
      tokenCalls++;
      return Response.json({ access_token: 'fake-access', refresh_token: `fake-refresh-${tokenCalls}`, expires_in: 3600 });
    }
    assert.ok(String(url).startsWith('https://graph.microsoft.com/v1.0/me/drive') || String(url).startsWith('https://graph.microsoft.com/v1.0/shares/u!'));
    if (String(url).includes('/shares/')) return Response.json({ id: 'folder', folder: {}, parentReference: { driveId }, webUrl: 'https://example.sharepoint.com/folder' });
    assert.equal(new Headers(options.headers).get('Authorization'), 'Bearer fake-access');
    if (String(url).endsWith('/me/drive')) return Response.json({ id: driveId, driveType: 'business', owner: { user: { id: 'owner', displayName: 'Test Microsoft' } } });
    if (String(url).endsWith('/me/drive/root')) return Response.json(items.get('root'));
    const path = decodeURIComponent(String(url).split('/v1.0')[1]);
    if (String(url).endsWith('/content')) {
      uploads++;
      if (onUpload) { const callback = onUpload; onUpload = null; await callback(); }
      if (failUpload) return new Response('', { status: 429, headers: { 'Retry-After': '120' } });
      const match = path.match(/\/items\/([^/]+):\/(.+):\/content$/);
      assert.ok(match, path);
      let item = findItem(match[1], match[2]);
      if (!item) { item = { id: 'file-' + ++itemCounter, name: match[2], parent: match[1] }; items.set(item.id, item); }
      return Response.json(item);
    }
    if (options.method === 'POST' && path.endsWith('/children')) {
      const parent = path.match(/\/items\/([^/]+)\/children$/)[1], body = JSON.parse(options.body);
      if (findItem(parent, body.name)) return new Response('', { status: 409 });
      const item = { id: 'folder-' + ++itemCounter, name: body.name, parent, folder: {} }; items.set(item.id, item); return Response.json(item);
    }
    if (options.method === 'PATCH') {
      const id = path.match(/\/items\/([^/]+)$/)[1], item = items.get(id), body = JSON.parse(options.body);
      assert.ok(item, path);
      if (item.eTag) assert.equal(new Headers(options.headers).get("If-Match"), item.eTag);
      const parent = body.parentReference?.id ?? item.parent;
      const collision = findItem(parent, body.name ?? item.name);
      if (collision && collision.id !== id) return new Response('', { status: 409 });
      item.name = body.name ?? item.name; item.parent = parent; return Response.json(item);
    }
    const lookup = path.match(/\/items\/([^/]+):\/(.+)$/);
    if (lookup) { const item = findItem(lookup[1], lookup[2]); return item ? Response.json(item) : new Response('', { status: 404 }); }
    throw new Error('Unexpected fake Graph request: ' + path);
  };
  try {
    await t.test('missing configuration leaves Google unchanged', async () => {
      assert.equal(await server.backupMode(), 'google');
      assert.equal((await server.oneDriveStatus()).configured, false);
      await server.queueOneDrive('file', 'f-1');
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM onedrive_jobs').get().n, 0);
    });
    Object.assign(env, { PROCONECT_APP_URL: 'https://example.test', ONEDRIVE_CLIENT_ID: '11111111-1111-1111-1111-111111111111', ONEDRIVE_TENANT_ID: '22222222-2222-2222-2222-222222222222', ONEDRIVE_CLIENT_SECRET: 'fake-test-secret', ONEDRIVE_ENCRYPTION_KEY: 'ab'.repeat(32) });
    await t.test('origin check does not trust the request host', () => {
      assert.equal(server.oneDriveSameOrigin(new Request('https://evil.test', { headers: { Origin: 'https://evil.test' } })), false);
      assert.equal(server.oneDriveSameOrigin(new Request('https://example.test', { headers: { Origin: 'https://example.test' } })), true);
    });
    let state;
    await t.test('OAuth uses PKCE, encrypted verifier, exact callback and session-bound one-use state', async () => {
      const url = new URL(await server.beginOneDrive('session-1')); state = url.searchParams.get('state');
      assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
      assert.equal(url.searchParams.get('redirect_uri'), 'https://example.test/api/onedrive/callback');
      assert.equal(url.searchParams.get('scope'), 'offline_access https://graph.microsoft.com/Files.ReadWrite');
      assert.ok(db.prepare('SELECT verifier FROM onedrive_oauth_states').get().verifier.includes('.'));
      await assert.rejects(server.finishOneDrive('other-session', state, 'code'));
      assert.equal(tokenCalls, 0);
      await server.finishOneDrive('session-1', state, 'code');
      await assert.rejects(server.finishOneDrive('session-1', state, 'code'));
      const c = db.prepare('SELECT * FROM onedrive_connection').get();
      assert.equal(c.mode, 'google');
      assert.ok(!c.access_token.includes('fake-access'));
      assert.ok(!c.refresh_token.includes('fake-refresh'));
      assert.equal((await server.oneDriveStatus()).connected, true);
      assert.ok(!JSON.stringify(await server.oneDriveStatus()).includes('fake-access'));
    });
    await t.test('configured SharePoint folder is resolved through Graph shares and does not create a default folder', async () => {
      env.ONEDRIVE_FOLDER_URL = 'https://example-my.sharepoint.com/:f:/g/personal/test/SharedFolder?e=test';
      const before = calls.length;
      const url = new URL(await server.beginOneDrive('shared-session'));
      await server.finishOneDrive('shared-session', url.searchParams.get('state'), 'code');
      const encoded = 'u!' + Buffer.from(env.ONEDRIVE_FOLDER_URL).toString('base64url');
      assert.ok(calls.slice(before).includes('https://graph.microsoft.com/v1.0/shares/' + encoded + '/driveItem'));
      assert.ok(!calls.slice(before).some(url => url.includes('/me/drive/root')));
      assert.equal(db.prepare('SELECT root_id FROM onedrive_connection').get().root_id, 'folder');
      delete env.ONEDRIVE_FOLDER_URL;
    });
    await t.test('expired state rejected before token exchange', async () => {
      const u = new URL(await server.beginOneDrive('session-2'));
      db.exec('UPDATE onedrive_oauth_states SET expires_at = 0');
      await assert.rejects(server.finishOneDrive('session-2', u.searchParams.get('state'), 'code'));
      assert.equal(tokenCalls, 2);
    });
    await t.test('both destinations seed backlog; concurrent drains do not duplicate upload', async () => {
      await assert.rejects(server.setBackupMode('invalid'));
      await server.setBackupMode('both');
      assert.equal(await server.backupMode(), 'both');
      assert.equal((await server.oneDriveStatus()).pending, 2);
      await Promise.all([server.drainOneDrive(), server.drainOneDrive()]);
      assert.equal(uploads, 1);
      await server.drainOneDrive();
      assert.equal((await server.oneDriveStatus()).pending, 0);
    });
    await t.test('existing hash folder is renamed in place and the existing photo moves into its category', async () => {
      assert.equal(items.get('legacy-project').name, 'RID-1');
      const category = findItem('legacy-project', '03_Client');
      assert.ok(category);
      assert.equal(items.get('legacy-photo').parent, category.id);
      assert.equal(items.get('user-file').parent, 'legacy-project');
      assert.equal([...items.values()].filter(item => item.name === legacyFilename).length, 1);
      assert.ok(!calls.some(url => url.includes('/items/folder:/RID-1--') && url.endsWith('/content')));
    });
    await t.test('reorganization queues completed files and repeated runs do not duplicate photos', async () => {
      await server.reorganizeOneDrive();
      assert.equal((await server.oneDriveStatus()).pending, 2);
      await server.drainOneDrive(); await server.drainOneDrive();
      assert.equal((await server.oneDriveStatus()).pending, 0);
      assert.equal([...items.values()].filter(item => item.name === legacyFilename).length, 1);
      assert.equal(items.get('legacy-photo').id, 'legacy-photo');
    });
    await t.test('same original photo names remain distinct and are routed to their own sections', async () => {
      db.exec("INSERT INTO project_files (id,project_id,section,category,original_name,content_type,storage_key,geolocation,captured_at,uploaded_by) VALUES ('f-2','RID-1','splices','s1:open','photo.jpg','image/jpeg','object-2','44,26',1,'tech')");
      await server.queueOneDrive('file', 'f-2'); await server.drainOneDrive();
      const spliceName = await core.safeName('splices--photo.jpg', 'f-2');
      const spliceFolder = findItem('legacy-project', '05_Suduri FO');
      assert.ok(spliceFolder); assert.ok(findItem(spliceFolder.id, spliceName));
      assert.notEqual(spliceName, legacyFilename);
      assert.equal(items.get('legacy-photo').parent, findItem('legacy-project', '03_Client').id);
      await server.reorganizeOneDrive();
      await server.drainOneDrive(); await server.drainOneDrive(); await server.drainOneDrive();
      assert.equal((await server.oneDriveStatus()).pending, 0);
      assert.equal([...items.values()].filter(item => item.name === spliceName).length, 1);
    });
    await t.test('report changes enqueue a new revision', async () => {
      await server.queueOneDrive('project', 'RID-1');
      assert.equal((await server.oneDriveStatus()).pending, 1);
      await server.drainOneDrive();
      assert.equal((await server.oneDriveStatus()).pending, 0);
    });
    await t.test('an edit during upload remains pending after the old revision finishes', async () => {
      await server.queueOneDrive('project', 'RID-1');
      onUpload = () => server.queueOneDrive('project', 'RID-1');
      await server.drainOneDrive();
      assert.equal((await server.oneDriveStatus()).pending, 1);
      await server.drainOneDrive();
      assert.equal((await server.oneDriveStatus()).pending, 0);
    });
    await t.test('rate limits persist error and retry time, then recover without duplicate job', async () => {
      await server.queueOneDrive('file', 'f-1'); failUpload = true;
      await server.drainOneDrive();
      const job = db.prepare("SELECT * FROM onedrive_jobs WHERE id = 'file:f-1'").get();
      assert.match(job.last_error, /429/);
      assert.ok(job.next_at > Date.now() + 110000);
      const before = uploads; await server.drainOneDrive(); assert.equal(uploads, before);
      failUpload = false; await server.retryOneDrive(); await server.drainOneDrive();
      await server.drainOneDrive();
      assert.equal((await server.oneDriveStatus()).errors.length, 0);
    });
    await t.test('expired tokens rotate refresh token securely', async () => {
      const previousTokenCalls = tokenCalls;
      const before = db.prepare('SELECT refresh_token FROM onedrive_connection').get().refresh_token;
      db.exec('UPDATE onedrive_connection SET expires_at = 0');
      await server.queueOneDrive('file', 'f-1'); await server.drainOneDrive();
      assert.equal(tokenCalls, previousTokenCalls + 1);
      assert.notEqual(db.prepare('SELECT refresh_token FROM onedrive_connection').get().refresh_token, before);
    });
    await t.test('switching Microsoft drive requires explicit disconnect', async () => {
      driveId = 'other-drive';
      const u = new URL(await server.beginOneDrive('session-3'));
      await assert.rejects(server.finishOneDrive('session-3', u.searchParams.get('state'), 'code'), /alt OneDrive/);
      assert.equal(db.prepare('SELECT drive_id FROM onedrive_connection').get().drive_id, 'drive-1');
    });
    await t.test('reporting refresh queues changed inputs and daily refresh once into separate monthly files', async () => {
      db.exec(`CREATE TABLE app_reporting_state(id TEXT PRIMARY KEY,signature TEXT,daily_date TEXT);
        CREATE TABLE app_reporting_months(month TEXT PRIMARY KEY);
        CREATE TABLE app_users(username TEXT,name TEXT,role TEXT,active INTEGER,updated_at INTEGER);
        CREATE TABLE project_estimates(project_id TEXT,updated_at INTEGER);
        CREATE TABLE orange_oroc_tickets(id TEXT,updated_at INTEGER);
        ALTER TABLE projects ADD COLUMN technician_username TEXT;
        ALTER TABLE projects ADD COLUMN activity_type TEXT;
        ALTER TABLE projects ADD COLUMN updated_at INTEGER;
        ALTER TABLE project_field_documentation ADD COLUMN updated_at INTEGER;
        ALTER TABLE project_files ADD COLUMN created_at INTEGER;`);
      env.PROCONECT_REPORTING_ENABLED = '1';
      const morning = Date.parse('2026-11-18T08:00:00Z');
      await server.scheduleReporting(morning);
      const readJob = () => db.prepare("SELECT * FROM onedrive_jobs WHERE kind='reporting' ORDER BY item_id").get();
      assert.equal(readJob().revision, 1);
      await server.scheduleReporting(morning);
      assert.equal(readJob().revision, 1);
      db.exec("INSERT INTO app_users VALUES ('new','New Technician','Tehnician',1,1)");
      await server.scheduleReporting(morning);
      assert.equal(readJob().revision, 2);
      const nightly = Date.parse('2026-11-18T21:55:00Z');
      await server.scheduleReporting(nightly);
      assert.equal(readJob().revision, 3);
      await server.scheduleReporting(nightly + 30000);
      assert.equal(readJob().revision, 3);
      await server.drainOneDrive();
      assert.equal(readJob().done_revision, 3);
      await server.drainOneDrive();
      assert.ok(calls.some(url => url.endsWith('/Reporting%20b2b%202026-10.xlsx:/content')));
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM onedrive_jobs WHERE kind='reporting'").get().n, 2);
      delete env.PROCONECT_REPORTING_ENABLED;
    });
    await t.test('manual reporting refresh works without daily scheduling and waits for upload completion or exposes errors', async () => {
      assert.equal(env.PROCONECT_REPORTING_ENABLED, undefined);
      const projectsBefore = db.prepare("SELECT revision FROM onedrive_jobs WHERE kind='project'").all();
      db.prepare("UPDATE onedrive_connection SET lease='other-worker',lease_until=?").run(Date.now() + 60000);
      await server.refreshReportingNow();
      assert.equal((await server.oneDriveStatus()).reporting.pending, true);
      assert.deepEqual(db.prepare("SELECT revision FROM onedrive_jobs WHERE kind='project'").all(), projectsBefore);
      db.exec("UPDATE onedrive_connection SET lease='',lease_until=0");
      await server.drainOneDrive();
      await server.drainOneDrive();
      assert.deepEqual((await server.oneDriveStatus()).reporting, { pending: false, error: '' });
      failUpload = true;
      await server.refreshReportingNow();
      const failed = (await server.oneDriveStatus()).reporting;
      assert.equal(failed.pending, true);
      assert.match(failed.error, /429/);
      failUpload = false;
      await server.refreshReportingNow();
      await server.drainOneDrive();
      assert.deepEqual((await server.oneDriveStatus()).reporting, { pending: false, error: '' });
    });
    await t.test('previously exported months remain queued when all their records move to another month', async () => {
      globalThis.__od.months = ['2026-11'];
      await server.refreshReportingNow();
      const jobs = db.prepare("SELECT item_id FROM onedrive_jobs WHERE kind='reporting' ORDER BY item_id").all();
      assert.deepEqual(jobs.map(job => job.item_id), ['2026-10', '2026-11']);
      await server.drainOneDrive();
      assert.equal((await server.oneDriveStatus()).reporting.pending, false);
      globalThis.__od.months = ['2026-10', '2026-11'];
    });
    await t.test('Google-only stops OneDrive; disconnect keeps remote copies', async () => {
      await server.setBackupMode('google');
      await assert.rejects(server.refreshReportingNow(), /selectează/);
      const before = uploads;
      await server.queueOneDrive('file', 'f-1'); await server.drainOneDrive();
      assert.equal(uploads, before);
      await server.setBackupMode('both');
      assert.equal((await server.oneDriveStatus()).pending, 1, 'reenabling refreshes project exports changed while paused');
      const callsBefore = calls.length;
      await server.disconnectOneDrive();
      assert.equal(calls.length, callsBefore);
      assert.equal((await server.oneDriveStatus()).connected, false);
      assert.equal(await server.backupMode(), 'google');
    });
  } finally { globalThis.fetch = originalFetch; delete globalThis.__od; db.close(); }
});


test('clean project folder names and all field categories use stable human-readable paths', () => {
  assert.equal(core.projectFolderName('RID1840056'), 'RID1840056');
  for (const id of ['../RID1', 'a/b', 'RID1.', '', ' RID1']) assert.throws(() => core.projectFolderName(id));
  assert.equal(core.oneDriveSectionFolder('client'), '03_Client');
  assert.equal(core.oneDriveSectionFolder('site-a'), '03_Operatiuni site A');
  assert.equal(core.oneDriveSectionFolder('splices'), '05_Suduri FO');
  assert.equal(core.oneDriveSectionFolder('../unknown'), '08_Alte fisiere');
});
