/**
 * Physical AI Data Exchange — production readiness (dataset-store OS 04–10).
 * Pattern mirrors:
 *  - apps/marketing/src/pages/readiness/ProductionReadinessPage.tsx (MyFace tree)
 *  - AiKOVA/src/crm/projectReadinessData.ts (AI Receptionist catalog)
 *
 * System code reference: myface/ARCHITECTURE.md § Production Readiness
 */

export type DsStatus = 'DONE' | 'WIP' | 'TODO' | 'NEXT';

export type DsItem = {
  id: string;
  label: string;
  pct: number;
  status: DsStatus;
  href?: string;
  desc?: string;
  left?: string;
  files?: string;
};

export type DsPhase = {
  title: string;
  pct: number;
  items: DsItem[];
};

export const DATASET_STORE_READINESS = {
  name: 'Physical AI Data Exchange',
  shortName: 'Dataset Store',
  liveUrl: 'https://myfaceprofile.aikova.co.uk/dataset-store/uprm',
  localUrl: 'http://127.0.0.1:3000/dataset-store/readiness',
  repoFiles: [
    'ARCHITECTURE.md',
    'apps/marketing/src/pages/readiness/ProductionReadinessPage.tsx',
    'apps/marketing/src/pages/readiness/datasetStoreReadinessData.ts',
    'supabase/pipeline_pad.sql',
    'server/pipeline-api.mjs',
  ],
  scannedAt: '2026-12-17',
  summary:
    'Contributor-first UPRM + admin-posted pipeline (OS04→10). My Journey pad and Postgres pipeline API built in repo; VPS apply + buyer desk are the open gates.',
} as const;

export const DS_CIRCLES: { label: string; pct: number; sub: string; color: string }[] = [
  { label: 'Overall', pct: 74, sub: 'Weighted phases', color: '#8FFF4A' },
  { label: 'Contributor UPRM', pct: 88, sub: 'Desk + pad code', color: '#00E5C0' },
  { label: 'Pipeline gates', pct: 72, sub: 'API + migrations', color: '#FFE600' },
  { label: 'OS 04–10 UI', pct: 85, sub: 'Wizards + fonts', color: '#8B5CF6' },
  { label: 'Buyer UPRM', pct: 38, sub: 'Next track', color: '#FF8A00' },
  { label: 'VPS live', pct: 45, sub: 'Deploy verify', color: '#FF6B6B' },
];

export const DS_LEFT_NOW: { pri: number; title: string; detail: string }[] = [
  {
    pri: 1,
    title: 'VPS: pipeline_pad migration + pipeline-api :3048',
    detail: 'SSH to 87.106.103.43 · apply-pipeline-pad-remote.sh · nginx /api/pipeline/ · smoke GET /api/pipeline/my',
  },
  {
    pri: 2,
    title: 'E2E pipeline T1–T10 on live Postgres',
    detail: 'Admin post → match → accept → capture save → QA handoff · no localStorage pipeline state in prod paths',
  },
  {
    pri: 3,
    title: 'Buyer track',
    detail: 'BuyerDesk + delivery-only My Journey · buyer_id on pipeline_tasks · OS08-first gates',
  },
];

export const DS_PHASES: DsPhase[] = [
  {
    title: '0 • System code & replication',
    pct: 100,
    items: [
      {
        id: 'sys-arch',
        label: 'ARCHITECTURE.md — readiness replication documented',
        pct: 100,
        status: 'DONE',
        files: 'ARCHITECTURE.md',
        desc: 'Production Readiness page copied from ai-receptionist pattern',
        href: '/architecture',
      },
      {
        id: 'sys-readiness',
        label: 'MyFace tree readiness (/readiness)',
        pct: 95,
        status: 'DONE',
        href: '/readiness',
        desc: 'Dual MVP / Full Tree monitor · export JSON · local notes',
      },
      {
        id: 'sys-ds-readiness',
        label: 'Dataset-store readiness (this page)',
        pct: 100,
        status: 'DONE',
        href: '/dataset-store/readiness',
        desc: 'Local web view for Physical AI delivery — separate from 640-file tree',
      },
      {
        id: 'sys-aikova',
        label: 'AiKOVA PROJECT_READINESS catalog entry',
        pct: 50,
        status: 'WIP',
        left: 'MyFace Profile still generic 52% pack — point liveUrl to /dataset-store/readiness',
        files: 'AiKOVA/src/crm/projectReadinessData.ts',
      },
    ],
  },
  {
    title: 'A • Production auth · MICA · memory',
    pct: 82,
    items: [
      {
        id: 'auth-mf',
        label: 'MF- / BUY- code login + mf_prod cookie',
        pct: 90,
        status: 'DONE',
        href: '/dataset-store/login',
        files: 'lib/production/session.ts · auth.ts',
      },
      {
        id: 'mica-contrib',
        label: 'MICA contributor onboarding + passport',
        pct: 88,
        status: 'DONE',
        href: '/dataset-store/contributors/onboarding',
      },
      {
        id: 'mica-buyer',
        label: 'MICA-B buyer onboarding',
        pct: 85,
        status: 'DONE',
        href: '/dataset-store/buyers/onboarding',
      },
      {
        id: 'uprm-memory',
        label: 'uprm_states / uprm_events Postgres',
        pct: 80,
        status: 'WIP',
        left: 'REST timeout falls back to polish banner — memory feeds open requests when live',
        files: 'supabase/uprm.sql',
      },
    ],
  },
  {
    title: 'B • Contributor UPRM (main brain)',
    pct: 88,
    items: [
      {
        id: 'desk',
        label: 'ContributorDesk — wallet · funnel · task requests',
        pct: 92,
        status: 'DONE',
        href: '/dataset-store/uprm?role=contributor',
        files: 'ContributorDesk.tsx',
      },
      {
        id: 'pad',
        label: 'Floating My Journey timeline pad',
        pct: 85,
        status: 'WIP',
        href: '/dataset-store/uprm?role=contributor',
        left: 'Live badge needs pipeline-api on VPS · local: scripts/dev-my-journey.sh',
        files: 'FloatingTimelinePad.tsx · pipeline-api',
      },
      {
        id: 'accept',
        label: 'Accept task → pipeline API → OS05 gate',
        pct: 82,
        status: 'WIP',
        files: 'UprmPage.tsx · lib/pipeline/api.ts',
      },
      {
        id: 'typography',
        label: 'OS fonts match UPRM (Inter + Poppins)',
        pct: 100,
        status: 'DONE',
        files: 'uprm.css · os04–os10.css',
      },
    ],
  },
  {
    title: 'C • Pipeline (Postgres only)',
    pct: 72,
    items: [
      {
        id: 'schema',
        label: 'pipeline_tasks · pipeline_events · pipeline_progress',
        pct: 100,
        status: 'DONE',
        files: 'supabase/pipeline_pad.sql',
      },
      {
        id: 'api',
        label: 'REST /api/pipeline/* (auth X-MF-Code)',
        pct: 90,
        status: 'DONE',
        files: 'server/pipeline-api.mjs',
      },
      {
        id: 'gates',
        label: 'OS05–10 PipelineTaskGate + handoffs',
        pct: 78,
        status: 'WIP',
        left: 'Preview paths still use handoff localStorage when Postgres empty',
      },
      {
        id: 'os04-seed',
        label: 'Admin post → pipeline_tasks on match',
        pct: 40,
        status: 'TODO',
        left: 'Today: sync on GET /my from os04_pipeline_videos',
      },
    ],
  },
  {
    title: 'D • OS 04–10 floors',
    pct: 85,
    items: [
      { id: 'os04', label: 'OS04 Task floor · matching · pipeline videos', pct: 88, status: 'DONE', href: '/dataset-store/os04' },
      { id: 'os05', label: 'OS05 Capture Wizard', pct: 90, status: 'DONE', href: '/dataset-store/os05' },
      { id: 'os06', label: 'OS06 QA Wizard', pct: 88, status: 'DONE', href: '/dataset-store/os06' },
      { id: 'os07', label: 'OS07 Packaging', pct: 85, status: 'DONE', href: '/dataset-store/os07' },
      { id: 'os08', label: 'OS08 Delivery + blueprint', pct: 85, status: 'DONE', href: '/dataset-store/os08' },
      { id: 'os09', label: 'OS09 Eligible invoice (spend-only MCL)', pct: 82, status: 'DONE', href: '/dataset-store/os09' },
      { id: 'os10', label: 'OS10 Legal proof', pct: 80, status: 'DONE', href: '/dataset-store/os10' },
    ],
  },
  {
    title: 'E • Buyer UPRM (next)',
    pct: 38,
    items: [
      {
        id: 'buyer-dash',
        label: 'Buyer wallet · briefs · deliveries on UprmPage',
        pct: 55,
        status: 'WIP',
        href: '/dataset-store/uprm?role=buyer',
      },
      {
        id: 'buyer-desk',
        label: 'BuyerDesk parity + delivery journey pad',
        pct: 10,
        status: 'NEXT',
        left: 'No capture controls · delivery stages only',
      },
      {
        id: 'buyer-pipeline',
        label: 'Buyer pipeline rows + read API',
        pct: 15,
        status: 'TODO',
      },
    ],
  },
  {
    title: 'F • Infra · deploy',
    pct: 48,
    items: [
      {
        id: 'vps',
        label: 'VPS Postgres + PostgREST myfaceprofile',
        pct: 70,
        status: 'WIP',
        desc: 'myfaceprofile.aikova.co.uk/rest/v1',
      },
      {
        id: 'nginx',
        label: 'nginx /api/pipeline proxy',
        pct: 90,
        status: 'DONE',
        files: 'deploy/nginx-myfaceprofile.conf',
        left: 'Reload after pipeline-api systemd',
      },
      {
        id: 'ssh',
        label: 'Remote migrate + dist deploy',
        pct: 30,
        status: 'TODO',
        left: 'SSH timeout from dev — run apply scripts on VPS when active',
      },
    ],
  },
];

export function datasetStoreOverall(): number {
  if (!DS_PHASES.length) return 0;
  return Math.round(DS_PHASES.reduce((s, p) => s + p.pct, 0) / DS_PHASES.length);
}