/** OS 08 DB — same supabase-js client as OS 04 / 05 / 06 / 07. No IndexedDB. */

import { supabase, isSupabaseConfigured } from '../supabase';
import { getPipeline, updatePipelineVideo } from '../os04/db';
import type { Actor } from '../os04/schema';
import { getPackage, getPackages } from '../os07/db';
import type { DatasetPackage } from '../os07/schema';
import {
  addDays,
  checkLinkValid,
  confirmDelivery as confirmPure,
  createDelivery as createPure,
  expireDelivery,
  generateSignedLink,
  getDeliveryForBuyer,
  getDeliveryForContributor,
  methodFromUi,
  recordDownload as recordPure,
  revokeDelivery as revokePure,
  tokenFromLink,
  verifyChecksum as verifyPure,
  type BuyerLike,
  type DownloadedFile,
} from './delivery';
import { emptyAudit } from './schema';
import type { BuyerDelivery, DeliveryAudit, Os08Method, Os08Status } from './schema';
import { buildSeedDeliveries, type SeedPackage } from './seed';

const T_DEL = 'os08_buyer_deliveries';
const T_AUD = 'os08_delivery_audit';
const T_PKG = 'os07_dataset_packages';

function mustClient() {
  if (!supabase || !isSupabaseConfigured) throw new Error('Supabase is not configured');
  return supabase;
}

function toDelRow(d: BuyerDelivery) {
  return {
    id: d.id,
    delivery_id: d.deliveryId,
    package_id: d.packageId,
    package_code: d.packageCode,
    task_id: d.taskId,
    task_name: d.taskName,
    buyer_id: d.buyerId,
    buyer_code: d.buyerCode,
    buyer_company: d.buyerCompany,
    licence: d.licence,
    licence_scope: d.licenceScope,
    delivery_method: d.deliveryMethod,
    signed_link: d.signedLink,
    expires_at: d.expiresAt || null,
    download_count: d.downloadCount,
    total_files: d.totalFiles,
    downloaded_files: d.downloadedFiles,
    checksum_verified: d.checksumVerified,
    status: d.status,
    payload: d,
    created_at: d.createdAt,
    updated_at: d.updatedAt,
  };
}

function fromDelRow(r: { payload?: BuyerDelivery }): BuyerDelivery {
  if (r.payload && r.payload.id) return r.payload;
  throw new Error('Delivery row missing payload');
}

function toAudRow(a: DeliveryAudit) {
  return {
    id: a.id,
    delivery_id: a.deliveryId,
    actor_code: a.actorCode,
    actor_role: a.actorRole,
    action: a.action,
    video_id: a.videoId || '',
    result: a.result,
    reason: a.reason || '',
    created_at: a.createdAt,
  };
}

function fromAudRow(r: Record<string, unknown>): DeliveryAudit {
  return {
    id: String(r.id),
    deliveryId: String(r.delivery_id),
    actorCode: String(r.actor_code || 'SYSTEM'),
    actorRole: (r.actor_role as DeliveryAudit['actorRole']) || 'System',
    action: r.action as DeliveryAudit['action'],
    videoId: String(r.video_id || ''),
    result: (r.result as DeliveryAudit['result']) || 'Success',
    reason: String(r.reason || ''),
    createdAt: String(r.created_at),
  };
}

async function upsertDelivery(d: BuyerDelivery) {
  const db = mustClient();
  const { error } = await db.from(T_DEL).upsert(toDelRow(d), { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

async function appendAudit(a: DeliveryAudit) {
  const db = mustClient();
  const { error } = await db.from(T_AUD).insert(toAudRow(a));
  if (error) throw new Error(error.message);
}

async function listDeliveryRows(): Promise<BuyerDelivery[]> {
  const db = mustClient();
  const { data, error } = await db.from(T_DEL).select('payload, updated_at').order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map((row) => fromDelRow(row as { payload: BuyerDelivery }));
}

async function listAuditRows(deliveryUuid?: string): Promise<DeliveryAudit[]> {
  const db = mustClient();
  let q = db.from(T_AUD).select('*').order('created_at', { ascending: true });
  if (deliveryUuid) q = q.eq('delivery_id', deliveryUuid);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data || []).map((row) => fromAudRow(row as Record<string, unknown>));
}

function findDelivery(rows: BuyerDelivery[], id: string) {
  return rows.find((d) => d.id === id || d.deliveryId === id);
}

const adminActor: Actor = { role: 'admin', id: 'os08' };

export async function getReadyPackages(actor: Actor = adminActor): Promise<DatasetPackage[]> {
  const rows = (await getPackages(actor)) as DatasetPackage[];
  return rows.filter((p) => p.status === 'ReadyForDelivery' || p.status === 'Sealed');
}

async function loadPackage(packageId: string): Promise<DatasetPackage> {
  const pkg = await getPackage(packageId, adminActor);
  if (!pkg) throw new Error(`Unknown package ${packageId}`);
  return pkg;
}

export async function expireOldDeliveries(now = new Date()): Promise<number> {
  const rows = await listDeliveryRows();
  let n = 0;
  for (const d of rows) {
    if (d.status !== 'LinkCreated' && d.status !== 'Downloading') continue;
    if (!d.expiresAt || now.getTime() <= Date.parse(d.expiresAt)) continue;
    const { deliveryPatch, auditEntry } = expireDelivery(d, now);
    await upsertDelivery(deliveryPatch);
    await appendAudit(auditEntry);
    n += 1;
  }
  return n;
}

export async function getDeliveries(
  actor: Actor = adminActor,
  status?: Os08Status,
  buyerId?: string,
): Promise<{ delivery: BuyerDelivery; audit: DeliveryAudit[] }[]> {
  await expireOldDeliveries();
  let rows = await listDeliveryRows();
  if (status) rows = rows.filter((d) => d.status === status);
  if (buyerId) rows = rows.filter((d) => d.buyerId === buyerId || d.buyerCode === buyerId);
  if (actor.role === 'buyer') {
    rows = rows.filter((d) => d.buyerId === actor.id || d.buyerCode === actor.id);
  }
  if (actor.role === 'contributor') {
    rows = rows.filter((d) => d.files.some((f) => f.contributorCode === actor.id));
  }
  const audits = await listAuditRows();
  const byDel = new Map<string, DeliveryAudit[]>();
  for (const a of audits) {
    const list = byDel.get(a.deliveryId) || [];
    list.push(a);
    byDel.set(a.deliveryId, list);
  }
  return rows.map((d) => ({ delivery: d, audit: byDel.get(d.id) || [] }));
}

export async function getDelivery(id: string): Promise<{ delivery: BuyerDelivery; audit: DeliveryAudit[] }> {
  await expireOldDeliveries();
  const rows = await listDeliveryRows();
  const d = findDelivery(rows, id);
  if (!d) throw new Error(`Unknown delivery ${id}`);
  const audit = await listAuditRows(d.id);
  return { delivery: d, audit };
}

function buyerFrom(pkg: DatasetPackage, buyerId: string): BuyerLike {
  const code = buyerId.startsWith('B-') ? buyerId : pkg.buyerId || buyerId;
  return {
    id: buyerId || pkg.buyerId,
    code: code.length <= 8 ? code : `B-${code.slice(-3)}`,
    company: pkg.buyerCompany || '',
  };
}

export async function createDelivery(
  packageId: string,
  buyerId: string,
  method: Os08Method | string,
  expiryDays: 7 | 14 | 30,
): Promise<BuyerDelivery> {
  const pkg = await loadPackage(packageId);
  const { delivery, auditEntry } = createPure(pkg, buyerFrom(pkg, buyerId), methodFromUi(String(method)), expiryDays);
  await upsertDelivery(delivery);
  await appendAudit(auditEntry);
  return delivery;
}

export async function issueSignedLink(
  deliveryId: string,
  method: Os08Method | string,
  expiryDays: 7 | 14 | 30,
): Promise<BuyerDelivery> {
  const { delivery } = await getDelivery(deliveryId);
  const now = new Date();
  const expiresAt = addDays(now, expiryDays);
  const signedLink = generateSignedLink(delivery.deliveryId, expiresAt);
  const patched: BuyerDelivery = {
    ...delivery,
    buyerId: delivery.buyerId,
    deliveryMethod: methodFromUi(String(method)),
    signedLink,
    tokenHash: tokenFromLink(signedLink),
    expiresAt,
    status: 'LinkCreated',
    checksumVerified: false,
    updatedAt: now.toISOString(),
  };
  await upsertDelivery(patched);
  await appendAudit(
    emptyAudit({
      deliveryId: delivery.id,
      actorCode: 'ADMIN-001',
      actorRole: 'Admin',
      action: 'LinkCreated',
      result: 'Success',
      reason: `${methodFromUi(String(method))} · ${expiryDays}d`,
      createdAt: now.toISOString(),
    }),
  );
  return patched;
}

export async function recordDownloadInDb(
  deliveryId: string,
  videoId: string,
  actor: { code: string; role: DeliveryAudit['actorRole'] },
): Promise<BuyerDelivery> {
  const { delivery } = await getDelivery(deliveryId);
  const { deliveryPatch, auditEntry, extraAudit } = recordPure(delivery, videoId, actor);
  if (extraAudit) await appendAudit(extraAudit);
  if (deliveryPatch !== delivery) await upsertDelivery(deliveryPatch);
  await appendAudit(auditEntry);
  return deliveryPatch;
}

export async function verifyChecksumInDb(
  deliveryId: string,
  manifest: { videos: { videoId: string; checksum: string }[] },
  files: DownloadedFile[],
): Promise<{ verified: boolean; failures: string[]; delivery: BuyerDelivery }> {
  const { delivery } = await getDelivery(deliveryId);
  const { verified, failures, auditEntry } = verifyPure(delivery, manifest, files);
  const next: BuyerDelivery = {
    ...delivery,
    checksumVerified: verified,
    updatedAt: new Date().toISOString(),
  };
  await upsertDelivery(next);
  await appendAudit(auditEntry);
  return { verified, failures, delivery: next };
}

async function setPackageStatus(packageId: string, status: 'Delivered') {
  const db = mustClient();
  const { data, error } = await db.from(T_PKG).select('payload').eq('id', packageId).maybeSingle();
  if (error) throw new Error(error.message);
  const pkg = data?.payload as DatasetPackage | undefined;
  if (!pkg?.id) throw new Error(`Unknown package ${packageId}`);
  const next: DatasetPackage = { ...pkg, status, updatedAt: new Date().toISOString() };
  const { error: u } = await db.from(T_PKG).upsert(
    {
      id: next.id,
      package_id: next.packageId,
      task_id: next.taskId,
      task_name: next.taskName,
      buyer_id: next.buyerId,
      buyer_company: next.buyerCompany,
      licence: next.licence,
      licence_scope: next.licenceScope,
      licence_version: next.licenceVersion,
      video_count: next.videoCount,
      target_count: next.targetCount,
      total_duration_sec: next.totalDurationSec,
      total_size_bytes: next.totalSizeBytes,
      manifest_json: next.manifestJson,
      certificate_url: next.certificateUrl,
      status: next.status,
      payload: next,
      updated_at: next.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (u) throw new Error(u.message);
}

export async function confirmDeliveryInDb(deliveryId: string, buyerId: string): Promise<BuyerDelivery> {
  const { delivery } = await getDelivery(deliveryId);
  const { deliveryPatch, packagePatch, pipelinePatch, auditEntry } = confirmPure(delivery, {
    id: buyerId,
    code: delivery.buyerCode,
    company: delivery.buyerCompany,
  });
  await upsertDelivery(deliveryPatch);
  await appendAudit(auditEntry);
  await setPackageStatus(packagePatch.id, 'Delivered');
  const pipeline = await getPipeline();
  for (const p of pipelinePatch) {
    if (!p.id) continue;
    const row = pipeline.find((v) => v.id === p.id || v.videoId === p.id);
    if (!row) continue;
    if (row.status === 'Delivered' || row.status === 'Paid') continue;
    await updatePipelineVideo(row.id, 'Delivered', adminActor);
  }
  return deliveryPatch;
}

export async function revokeDeliveryInDb(deliveryId: string, adminId: string, reason: string): Promise<BuyerDelivery> {
  const { delivery } = await getDelivery(deliveryId);
  const { deliveryPatch, auditEntry } = revokePure(delivery, { code: adminId || 'ADMIN-001' }, reason);
  await upsertDelivery(deliveryPatch);
  await appendAudit(auditEntry);
  return deliveryPatch;
}

export function deliveryView(delivery: BuyerDelivery, audit: DeliveryAudit[], actor: Actor) {
  if (actor.role === 'buyer') return getDeliveryForBuyer(delivery, audit, actor.id);
  if (actor.role === 'contributor') return getDeliveryForContributor(delivery, actor.id);
  return { ...delivery, audit };
}

export async function seedIfEmpty(): Promise<{ seeded: boolean; deliveries: number; audits: number }> {
  const db = mustClient();
  const { count, error } = await db.from(T_DEL).select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  if ((count || 0) > 0) return { seeded: false, deliveries: count || 0, audits: 0 };

  const pkgs = (await getPackages(adminActor)) as DatasetPackage[];
  const seedPkgs: SeedPackage[] = pkgs.map((p) => ({
    id: p.id,
    packageId: p.packageId,
    taskId: p.taskId,
    taskName: p.taskName,
    buyerId: p.buyerId,
    buyerCompany: p.buyerCompany,
    licence: p.licence,
    licenceScope: p.licenceScope,
    videoCount: p.videoCount,
    totalSizeBytes: p.totalSizeBytes,
    updatedAt: p.updatedAt,
    createdAt: p.createdAt,
    videos: (p.videos || []).map((v) => ({
      videoId: v.videoId,
      pipelineVideoId: v.pipelineVideoId,
      contributorCode: v.contributorCode,
      qaScore: v.qaScore,
      checksum: v.checksum,
      fileSizeBytes: v.fileSizeBytes,
    })),
  }));
  const { deliveries, audits } = buildSeedDeliveries(seedPkgs);
  for (const d of deliveries) await upsertDelivery(d);
  for (const a of audits) await appendAudit(a);
  return { seeded: true, deliveries: deliveries.length, audits: audits.length };
}

export { checkLinkValid };
export type { BuyerDelivery, DeliveryAudit };
