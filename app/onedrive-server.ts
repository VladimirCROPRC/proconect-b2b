import { env } from "cloudflare:workers";
import { getRawDb } from "../db";
import { bucket, getFileRow } from "./project-server";
import { base64url, decode64, fixedOrigin, retryDelay, safeName, projectFolderName, oneDriveSectionFolder, usesOneDrive, validMode, type BackupMode } from "./onedrive-core";

type Environment = { PROCONECT_REPORTING_ENABLED?: string; ONEDRIVE_FOLDER_URL?: string; PROCONECT_APP_URL?: string; ONEDRIVE_CLIENT_ID?: string; ONEDRIVE_TENANT_ID?: string; ONEDRIVE_CLIENT_SECRET?: string; ONEDRIVE_ENCRYPTION_KEY?: string };
type Connection = { mode: BackupMode; generation: string; access_token: string; refresh_token: string; expires_at: number; drive_id: string; root_id: string; root_url: string; account: string; owner_id: string; lease: string; lease_until: number };
type Job = { id: string; kind: "file" | "project" | "reporting"; item_id: string; revision: number; attempts: number };
type Item = { id: string; eTag?: string; parentReference?: { driveId?: string }; webUrl?: string; folder?: object; driveType?: string; owner?: { user?: { id?: string; displayName?: string; email?: string } } };
const encoder = new TextEncoder();
const settingsId = "onedrive";
const scope = "offline_access https://graph.microsoft.com/Files.ReadWrite";
const environment = () => env as unknown as Environment;
export function oneDriveConfigured() {
  const e = environment();
  return Boolean(e.PROCONECT_APP_URL && e.ONEDRIVE_CLIENT_ID && e.ONEDRIVE_TENANT_ID && e.ONEDRIVE_CLIENT_SECRET && e.ONEDRIVE_ENCRYPTION_KEY);
}
function config() {
  const e = environment();
  if (!oneDriveConfigured()) throw new Error("Configurează variabilele OneDrive ale aplicației înainte de conectare.");
  const guid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
  if (!guid.test(e.ONEDRIVE_CLIENT_ID!) || !guid.test(e.ONEDRIVE_TENANT_ID!) || !/^[a-f0-9]{64}$/i.test(e.ONEDRIVE_ENCRYPTION_KEY!)) throw new Error("Configurarea OneDrive nu este validă.");
  return { client: e.ONEDRIVE_CLIENT_ID!, tenant: e.ONEDRIVE_TENANT_ID!, secret: e.ONEDRIVE_CLIENT_SECRET!, key: e.ONEDRIVE_ENCRYPTION_KEY!, origin: fixedOrigin(e.PROCONECT_APP_URL!) };
}
async function cryptKey() {
  return crypto.subtle.importKey("raw", Uint8Array.from(config().key.match(/../g)!, n => parseInt(n, 16)), "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function seal(value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: encoder.encode("proconect-onedrive-v1") }, await cryptKey(), encoder.encode(value));
  return `${base64url(iv)}.${base64url(new Uint8Array(ciphertext))}`;
}
async function unseal(value: string) {
  const [iv, ciphertext] = value.split(".");
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode64(iv), additionalData: encoder.encode("proconect-onedrive-v1") }, await cryptKey(), decode64(ciphertext)));
}
async function connection() {
  return getRawDb().prepare("SELECT * FROM onedrive_connection WHERE id = ?").bind(settingsId).first<Connection>();
}
export async function backupMode(): Promise<BackupMode> {
  // A rollout without OneDrive secrets must keep the existing Google integration working.
  if (!oneDriveConfigured()) return "google";
  return (await connection())?.mode ?? "google";
}
export function oneDriveSameOrigin(request: Request) {
  try { return request.headers.get("Origin") === config().origin; } catch { return false; }
}
class RemoteFailure extends Error {
  constructor(message: string, public delay = 30_000) { super(message); }
}
async function exchange(parameters: URLSearchParams) {
  const c = config();
  parameters.set("client_id", c.client); parameters.set("client_secret", c.secret);
  const response = await fetch(`https://login.microsoftonline.com/${c.tenant}/oauth2/v2.0/token`, { method: "POST", body: parameters, signal: AbortSignal.timeout(8000), redirect: "error" });
  if (!response.ok) throw new RemoteFailure("Microsoft a refuzat autorizarea. Reconectează contul; dacă se solicită aprobarea administratorului, contactează IT.");
  const tokens = await response.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
  if (!tokens.access_token) throw new RemoteFailure("Microsoft nu a returnat un token valid.");
  return tokens;
}
async function graph(token: string, path: string, options: RequestInit = {}) {
  const ownDrive = path === "/me/drive" || path.startsWith("/me/drive/");
  const sharedFolder = /^\/shares\/u![A-Za-z0-9_-]+\/driveItem$/.test(path) && (!options.method || options.method === "GET");
  if (!ownDrive && !sharedFolder) throw new Error("Adresă Graph nepermisă.");
  const headers = new Headers(options.headers); headers.set("Authorization", `Bearer ${token}`);
  return fetch(`https://graph.microsoft.com/v1.0${path}`, { ...options, headers, redirect: "error", signal: AbortSignal.timeout(8000) });
}
async function checked(response: Response): Promise<Item> {
  if (!response.ok) throw new RemoteFailure(`OneDrive: operațiunea a eșuat (HTTP ${response.status}).${response.status === 401 || response.status === 403 ? " Reconectează contul sau solicită aprobarea IT." : ""}`, retryDelay(0, response.headers.get("Retry-After")));
  return response.json() as Promise<Item>;
}
async function folder(token: string, parent: string, name: string) {
  const path = `/me/drive/items/${encodeURIComponent(parent)}`;
  const lookup = () => graph(token, `${path}:/${encodeURIComponent(name)}`);
  let response = await lookup();
  if (response.status === 404) {
    response = await graph(token, `${path}/children`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }) });
    if (response.status === 409) response = await lookup();
  }
  const item = await checked(response);
  if (!item.id || !item.folder) throw new Error("Destinația OneDrive nu este un dosar.");
  return item;
}
async function lookupItem(token: string, parent: string, name: string) {
  const response = await graph(token, `/me/drive/items/${encodeURIComponent(parent)}:/${encodeURIComponent(name)}`);
  return response.status === 404 ? null : checked(response);
}
async function assertActiveConnection(c: Connection) {
  const current = await connection();
  if (!current || current.generation !== c.generation || current.lease !== c.lease || !usesOneDrive(current.mode)) throw new Error("Sincronizarea OneDrive a fost oprită.");
}
async function workFolder(token: string, c: Connection, projectId: string) {
  const name = projectFolderName(projectId);
  const clean = await lookupItem(token, c.root_id, name);
  const legacy = await lookupItem(token, c.root_id, await safeName(projectId, projectId));
  if (clean && !clean.folder || legacy && !legacy.folder) throw new Error("Dosarul lucrării intră în conflict cu un fișier existent.");
  if (clean) return { destination: clean, legacy };
  if (legacy) {
    await assertActiveConnection(c);
    // Rename the existing folder in place: item IDs, links and contents survive.
    const renamed = await checked(await graph(token, `/me/drive/items/${encodeURIComponent(legacy.id)}`, {
      method: "PATCH", headers: { "Content-Type": "application/json", ...(legacy.eTag ? { "If-Match": legacy.eTag } : {}) }, body: JSON.stringify({ name }),
    }));
    return { destination: { ...legacy, ...renamed }, legacy: null };
  }
  await assertActiveConnection(c);
  return { destination: await folder(token, c.root_id, name), legacy: null };
}
async function relocateExistingFile(token: string, c: Connection, destination: Item, parents: Item[], filename: string) {
  const target = await lookupItem(token, destination.id, filename);
  if (target) {
    if (target.folder) throw new Error("Destinația fișierului este un dosar.");
    return;
  }
  for (const parent of parents) {
    if (parent.id === destination.id) continue;
    const old = await lookupItem(token, parent.id, filename);
    if (!old) continue;
    if (old.folder) throw new Error("Copia veche a fișierului este un dosar.");
    await assertActiveConnection(c);
    await checked(await graph(token, `/me/drive/items/${encodeURIComponent(old.id)}`, {
      method: "PATCH", headers: { "Content-Type": "application/json", ...(old.eTag ? { "If-Match": old.eTag } : {}) },
      body: JSON.stringify({ parentReference: { id: destination.id }, name: filename }),
    }));
    return;
  }
}
export async function beginOneDrive(sessionId: string) {
  const c = config();
  const state = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(verifier))));
  await getRawDb().batch([
    getRawDb().prepare("DELETE FROM onedrive_oauth_states WHERE expires_at < ? OR session_id = ?").bind(Date.now(), sessionId),
    getRawDb().prepare("INSERT INTO onedrive_oauth_states (id, session_id, verifier, expires_at) VALUES (?, ?, ?, ?)").bind(state, sessionId, await seal(verifier), Date.now() + 600_000),
  ]);
  const parameters = new URLSearchParams({ client_id: c.client, redirect_uri: `${c.origin}/api/onedrive/callback`, response_type: "code", response_mode: "query", scope, state, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account" });
  return `https://login.microsoftonline.com/${c.tenant}/oauth2/v2.0/authorize?${parameters}`;
}
export async function finishOneDrive(sessionId: string, state: string, code: string) {
  const c = config();
  // DELETE RETURNING atomically consumes state, bound to the current app session.
  const authorization = await getRawDb().prepare("DELETE FROM onedrive_oauth_states WHERE id = ? AND session_id = ? AND expires_at > ? RETURNING verifier").bind(state, sessionId, Date.now()).first<{ verifier: string }>();
  if (!authorization) throw new Error("Autorizarea a expirat sau a fost deja folosită. Reîncearcă din aplicație.");
  const tokens = await exchange(new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: await unseal(authorization.verifier), redirect_uri: `${c.origin}/api/onedrive/callback`, scope }));
  if (!tokens.refresh_token) throw new Error("Microsoft nu a acordat acces pentru sincronizarea în fundal.");
  const drive = await checked(await graph(tokens.access_token!, "/me/drive"));
  if (drive.driveType !== "business" || !drive.id) throw new Error("Conectează contul OneDrive de serviciu Microsoft 365.");
  const existing = await connection();
  if (existing?.drive_id && existing.drive_id !== drive.id) throw new Error("Este conectat alt OneDrive. Deconectează-l explicit înainte de schimbarea contului.");
  const sharedUrl = environment().ONEDRIVE_FOLDER_URL?.trim();
  let destination: Item;
  if (sharedUrl) {
    const url = new URL(sharedUrl);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".sharepoint.com") || url.username || url.password) {
      throw new Error("Introdu un link HTTPS către un folder SharePoint.");
    }
    const shareId = "u!" + base64url(encoder.encode(sharedUrl));
    destination = await checked(await graph(tokens.access_token!, `/shares/${encodeURIComponent(shareId)}/driveItem`));
    if (!destination.id || !destination.folder || destination.parentReference?.driveId !== drive.id) {
      throw new Error("Conectează contul Microsoft 365 care deține folderul indicat.");
    }
  } else {
    const root = await checked(await graph(tokens.access_token!, "/me/drive/root"));
    destination = await folder(tokens.access_token!, root.id, "Proconect B2B");
  }
  if (existing?.root_id && existing.root_id !== destination.id) {
    throw new Error("Deconectează OneDrive înainte de schimbarea folderului.");
  }
  const generation = crypto.randomUUID();
  await getRawDb().prepare("INSERT INTO onedrive_connection (id, mode, generation, access_token, refresh_token, expires_at, drive_id, root_id, root_url, account, owner_id, lease, lease_until) VALUES (?, 'google', ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0) ON CONFLICT(id) DO UPDATE SET generation = excluded.generation, access_token = excluded.access_token, refresh_token = excluded.refresh_token, expires_at = excluded.expires_at, drive_id = excluded.drive_id, root_id = excluded.root_id, root_url = excluded.root_url, account = excluded.account, owner_id = excluded.owner_id, lease = '', lease_until = 0")
    .bind(settingsId, generation, await seal(tokens.access_token!), await seal(tokens.refresh_token), Date.now() + (tokens.expires_in ?? 3600) * 1000, drive.id, destination.id, destination.webUrl ?? "", drive.owner?.user?.email ?? drive.owner?.user?.displayName ?? "OneDrive Microsoft 365", drive.owner?.user?.id ?? "").run();
}
export async function setBackupMode(value: unknown) {
  if (!validMode(value)) throw new Error("Destinație de salvare invalidă.");
  const c = await connection();
  if (usesOneDrive(value) && !c?.refresh_token) throw new Error("Conectează mai întâi OneDrive.");
  if (!c) return;
  await getRawDb().prepare("UPDATE onedrive_connection SET mode = ? WHERE id = ?").bind(value, settingsId).run();
  if (usesOneDrive(value)) await seedOneDrive();
}
export async function disconnectOneDrive() {
  await getRawDb().batch([
    getRawDb().prepare("DELETE FROM onedrive_oauth_states"),
    getRawDb().prepare("DELETE FROM onedrive_jobs"),
    getRawDb().prepare("DELETE FROM onedrive_connection"),
  ]);
  // Remote archives are deliberately retained. Revoke consent separately in Microsoft.
}
export async function queueOneDrive(kind: "file" | "project", id: string) {
  if (!usesOneDrive(await backupMode())) return;
  await getRawDb().prepare("INSERT INTO onedrive_jobs (id, kind, item_id, revision, done_revision, attempts, next_at, last_error) VALUES (?, ?, ?, 1, 0, 0, 0, '') ON CONFLICT(id) DO UPDATE SET revision = revision + 1, attempts = 0, next_at = 0, last_error = ''")
    .bind(`${kind}:${id}`, kind, id).run();
}
export async function seedOneDrive() {
  if (!usesOneDrive(await backupMode())) return;
  await getRawDb().batch([
    getRawDb().prepare("INSERT OR IGNORE INTO onedrive_jobs (id, kind, item_id) SELECT 'file:' || id, 'file', id FROM project_files"),
    getRawDb().prepare("INSERT INTO onedrive_jobs (id, kind, item_id) SELECT 'project:' || id, 'project', id FROM projects WHERE true ON CONFLICT(id) DO UPDATE SET revision = revision + 1, next_at = 0, last_error = ''"),
  ]);
}
export async function reorganizeOneDrive() {
  const c = await connection();
  if (!c?.refresh_token || !usesOneDrive(c.mode)) throw new Error("Conectează OneDrive și selectează destinația OneDrive.");
  // Revisit completed jobs as well: retry alone only revisits unfinished files.
  await getRawDb().batch([
    getRawDb().prepare("INSERT INTO onedrive_jobs (id,kind,item_id) SELECT 'file:' || id,'file',id FROM project_files WHERE true ON CONFLICT(id) DO UPDATE SET revision=revision+1,attempts=0,next_at=0,last_error=''"),
    getRawDb().prepare("INSERT INTO onedrive_jobs (id,kind,item_id) SELECT 'project:' || id,'project',id FROM projects WHERE true ON CONFLICT(id) DO UPDATE SET revision=revision+1,attempts=0,next_at=0,last_error=''"),
  ]);
}
export async function retryOneDrive() {
  await seedOneDrive();
  await getRawDb().prepare("UPDATE onedrive_jobs SET next_at = 0 WHERE revision > done_revision").run();
}
export async function oneDriveStatus() {
  const configured = oneDriveConfigured();
  if (!configured) return { configured: false, connected: false, mode: "google", account: "", rootUrl: "", synced: 0, pending: 0, errors: [] };
  config();
  const c = await connection();
  const counts = await getRawDb().prepare("SELECT SUM(CASE WHEN done_revision = revision THEN 1 ELSE 0 END) AS synced, SUM(CASE WHEN done_revision < revision THEN 1 ELSE 0 END) AS pending FROM onedrive_jobs").first<{ synced: number; pending: number }>();
  const errors = await getRawDb().prepare("SELECT kind, item_id, last_error FROM onedrive_jobs WHERE last_error != '' ORDER BY next_at LIMIT 10").all();
  const reports = await getRawDb().prepare("SELECT item_id,revision,done_revision,last_error FROM onedrive_jobs WHERE kind='reporting' ORDER BY item_id")
    .all<{ item_id: string; revision: number; done_revision: number; last_error: string }>();
  const reportingRows = reports.results ?? [];
  const failedReport = reportingRows.find(row => row.last_error);
  return { configured, connected: Boolean(c?.refresh_token), mode: c?.mode ?? "google", account: c?.account ?? "", rootUrl: c?.root_url ?? "", synced: counts?.synced ?? 0, pending: counts?.pending ?? 0, errors: errors.results ?? [],
    reporting: reportingRows.length ? { pending: reportingRows.some(row => row.done_revision < row.revision),
      error: failedReport ? `${failedReport.item_id}: ${failedReport.last_error}` : "" } : null };
}

async function queueMonthlyReporting(state?: { signature: string; dailyDate: string }, now = Date.now()) {
  const { reportingMonths } = await import("./reporting-server");
  const db = getRawDb();
  const known = await db.prepare("SELECT month FROM app_reporting_months ORDER BY month").all<{ month: string }>();
  // Remember exported months even after all their records are removed or moved
  // to another month, so a refresh can also clear their previous totals.
  const months = [...new Set([...(await reportingMonths(now)), ...(known.results ?? []).map(row => row.month)])]
    .filter(month => /^\d{4}-(0[1-9]|1[0-2])$/.test(month)).sort();
  const statements = [db.prepare("DELETE FROM onedrive_jobs WHERE id='reporting:centralizator'")];
  for (const month of months) {
    statements.push(db.prepare("INSERT OR IGNORE INTO app_reporting_months(month) VALUES (?)").bind(month));
    statements.push(db.prepare(`INSERT INTO onedrive_jobs(id,kind,item_id,revision,done_revision,attempts,next_at,last_error)
      VALUES (?,'reporting',?,1,0,0,0,'') ON CONFLICT(id) DO UPDATE SET revision=revision+1,attempts=0,next_at=0,last_error=''`)
      .bind(`reporting:${month}`, month));
  }
  if (state) {
    statements.push(db.prepare(`INSERT INTO app_reporting_state(id,signature,daily_date) VALUES ('centralizator',?,?)
      ON CONFLICT(id) DO UPDATE SET signature=excluded.signature,daily_date=excluded.daily_date`)
      .bind(state.signature, state.dailyDate));
  }
  await db.batch(statements);
}

export async function refreshReportingNow() {
  const c = await connection();
  if (!oneDriveConfigured() || !c?.refresh_token || !usesOneDrive(c.mode)) {
    throw new Error("Conectează OneDrive și selectează-l ca destinație pentru salvare.");
  }
  await queueMonthlyReporting();
  await drainOneDrive();
}
async function tokenFor(c: Connection) {
  if (c.expires_at > Date.now() + 60_000) return unseal(c.access_token);
  const tokens = await exchange(new URLSearchParams({ grant_type: "refresh_token", refresh_token: await unseal(c.refresh_token), scope }));
  const result = await getRawDb().prepare("UPDATE onedrive_connection SET access_token = ?, refresh_token = ?, expires_at = ? WHERE id = ? AND generation = ? AND lease = ?")
    .bind(await seal(tokens.access_token!), tokens.refresh_token ? await seal(tokens.refresh_token) : c.refresh_token, Date.now() + (tokens.expires_in ?? 3600) * 1000, settingsId, c.generation, c.lease).run();
  if (!result.meta.changes) throw new Error("Conexiunea OneDrive s-a schimbat. Reîncearcă.");
  return tokens.access_token!;
}
async function uploadJob(c: Connection, job: Job) {
  const token = await tokenFor(c);
  if (job.kind === "reporting") {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(job.item_id)) throw new Error("Lună de raportare invalidă. Reîncearcă actualizarea centralizatorului.");
    const { buildReportingWorkbook } = await import("./reporting-server");
    const bytes = await buildReportingWorkbook(job.item_id);
    const current = await connection();
    if (!current || current.generation !== c.generation || current.lease !== c.lease || !usesOneDrive(current.mode)) {
      throw new Error("Sincronizarea OneDrive a fost oprită.");
    }
    const name = encodeURIComponent(`Reporting b2b ${job.item_id}.xlsx`);
    await checked(await graph(token, `/me/drive/items/${encodeURIComponent(c.root_id)}:/${name}:/content`, {
      method: "PUT", headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
      body: bytes.buffer as ArrayBuffer,
    }));
    return;
  }
  let section: string | null = null;
  let projectId = job.item_id, filename: string, body: BodyInit, contentType = "application/json";
  if (job.kind === "file") {
    const file = await getFileRow(job.item_id);
    if (!file) return;
    projectId = file.project_id; section = file.section;
    const stored = await bucket().get(file.storage_key);
    if (!stored) throw new Error("Fișierul sursă nu mai este disponibil în stocarea aplicației.");
    filename = await safeName(`${file.section}--${file.original_name}`, file.id);
    body = await new Response(stored.body).arrayBuffer(); contentType = file.content_type;
  } else {
    const project = await getRawDb().prepare("SELECT * FROM projects WHERE id = ?").bind(projectId).first();
    if (!project) return;
    const documentation = await getRawDb().prepare("SELECT * FROM project_field_documentation WHERE project_id = ?").bind(projectId).first();
    const report = await getRawDb().prepare("SELECT * FROM project_reports WHERE project_id = ?").bind(projectId).first();
    const files = await getRawDb().prepare("SELECT id, section, category, original_name, geolocation, captured_at, uploaded_by FROM project_files WHERE project_id = ?").bind(projectId).all();
    filename = "Date_lucrare.json";
    body = JSON.stringify({ format: "proconect-project-v1", exportedAt: new Date().toISOString(), project, documentation, report, files: files.results }, null, 2);
  }
  await assertActiveConnection(c);
  const work = await workFolder(token, c, projectId);
  const destination = section ? await folder(token, work.destination.id, oneDriveSectionFolder(section)) : work.destination;
  await relocateExistingFile(token, c, destination, [work.destination, ...(work.legacy ? [work.legacy] : [])], filename);
  // Recheck before external write; switching/disconnecting does not resurrect old credentials.
  const current = await connection();
  if (!current || current.generation !== c.generation || current.lease !== c.lease || !usesOneDrive(current.mode)) throw new Error("Sincronizarea OneDrive a fost oprită.");
  await checked(await graph(token, `/me/drive/items/${encodeURIComponent(destination.id)}:/${encodeURIComponent(filename)}:/content`, { method: "PUT", headers: { "Content-Type": contentType }, body }));
}

export async function scheduleReporting(now = Date.now()) {
  if (environment().PROCONECT_REPORTING_ENABLED !== "1" || !oneDriveConfigured()) return;
  const c = await connection();
  if (!c?.refresh_token || !usesOneDrive(c.mode)) return;
  const db = getRawDb();
  const queries = [
    "SELECT username,name,role,active,updated_at FROM app_users ORDER BY username",
    "SELECT id,technician_username,activity_type,updated_at FROM projects ORDER BY id",
    "SELECT project_id,updated_at FROM project_estimates ORDER BY project_id",
    "SELECT project_id,updated_at FROM project_field_documentation ORDER BY project_id",
    "SELECT id,project_id,uploaded_by,created_at,captured_at FROM project_files ORDER BY id",
    "SELECT id,updated_at FROM orange_oroc_tickets ORDER BY id",
  ];
  const results = await Promise.all(queries.map(query => db.prepare(query).all()));
  const content = JSON.stringify(["monthly-reporting-v2-orange-2026-12-04", c.generation, ...results.map(result => result.results)]);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(content)));
  const signature = Array.from(digest, value => value.toString(16).padStart(2, "0")).join("");
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  const previous = await db.prepare("SELECT signature,daily_date FROM app_reporting_state WHERE id='centralizator'").first<{ signature: string; daily_date: string }>();
  const dailyDue = time >= "23:55" && previous?.daily_date !== day;
  if (previous?.signature === signature && !dailyDue) return;
  // Queue the refresh and record its input signature in one transaction. A
  // failed upload remains pending and can be retried after a server restart.
  await queueMonthlyReporting({ signature, dailyDate: dailyDue ? day : previous?.daily_date ?? "" }, now);
}
export async function drainOneDrive() {
  if (!oneDriveConfigured()) return;
  const lease = crypto.randomUUID();
  const c = await getRawDb().prepare("UPDATE onedrive_connection SET lease = ?, lease_until = ? WHERE id = ? AND mode IN ('onedrive', 'both') AND refresh_token != '' AND lease_until < ? RETURNING *")
    .bind(lease, Date.now() + 120_000, settingsId, Date.now()).first<Connection>();
  if (!c) return;
  try {
    const job = await getRawDb().prepare("SELECT * FROM onedrive_jobs WHERE revision > done_revision AND next_at <= ? ORDER BY CASE WHEN kind = 'reporting' THEN 0 ELSE 1 END, next_at, id LIMIT 1").bind(Date.now()).first<Job>();
    if (!job) return;
    try {
      await uploadJob(c, job);
      await getRawDb().prepare("UPDATE onedrive_jobs SET done_revision = ?, attempts = 0, last_error = '', next_at = 0 WHERE id = ? AND EXISTS (SELECT 1 FROM onedrive_connection WHERE generation = ? AND lease = ?)").bind(job.revision, job.id, c.generation, lease).run();
    } catch (error) {
      const message = error instanceof RemoteFailure ? error.message : "Sincronizarea nu a reușit. Verifică conexiunea și fișierul sursă, apoi reîncearcă.";
      const delay = Math.max(retryDelay(job.attempts), error instanceof RemoteFailure ? error.delay : 0);
      await getRawDb().prepare("UPDATE onedrive_jobs SET attempts = attempts + 1, next_at = ?, last_error = ? WHERE id = ? AND revision = ? AND EXISTS (SELECT 1 FROM onedrive_connection WHERE generation = ? AND lease = ?)").bind(Date.now() + delay, message, job.id, job.revision, c.generation, lease).run();
    }
  } finally {
    await getRawDb().prepare("UPDATE onedrive_connection SET lease = '', lease_until = 0 WHERE id = ? AND lease = ?").bind(settingsId, lease).run();
  }
}
