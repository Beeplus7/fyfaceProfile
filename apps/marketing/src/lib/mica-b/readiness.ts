import type { BuyerMemory, BuyerLevel, TodoItemB } from './types';
import { LEVEL_LABEL_B } from './types';

export type BuyerReadiness = {
  company: number;
  demand: number;
  spec: number;
  legal: number;
  qa: number;
  commercial: number;
  total: number;
  status: 'Ready for pilot' | 'In progress' | 'Needs attention' | 'Pilot live' | 'Production';
};

export function scoreBuyer(m: BuyerMemory): BuyerReadiness {
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const company =
    (m.company.legalName ? 25 : 0) +
    (m.company.registrationNumber ? 15 : 0) +
    (m.company.kycStatus === 'passed' ? 40 : m.company.email ? 10 : 0) +
    (m.company.spendApprover && m.company.qaApprover ? 20 : 0);
  const demand =
    (m.demand.model ? 20 : 0) +
    (m.demand.uselessIf ? 25 : 0) +
    (m.demand.tasks ? 20 : 0) +
    (m.demand.dpa ? 15 : 0) +
    (m.demand.request.name ? 20 : 0);
  const spec =
    (m.demand.spec.resolution ? 25 : 0) +
    (m.demand.spec.frameRate ? 20 : 0) +
    (m.demand.spec.mount ? 25 : 0) +
    (m.demand.spec.hardReject ? 30 : 0);
  const legal = Math.round((m.legal.items.filter((i) => i.accepted).length / Math.max(1, m.legal.items.length)) * 100);
  const qa =
    (m.qa.threshold ? 40 : 0) +
    (m.qa.delivery ? 30 : 0) +
    (m.qa.reviewer ? 30 : 0);
  const commercial =
    (m.commercial.pilotBudget ? 40 : 0) +
    (m.commercial.status === 'connected' ? 40 : 0) +
    (m.pilot.status === 'passed' ? 20 : m.pilot.status === 'in_progress' ? 10 : 0);
  const total = Math.round(
    clamp(company) * 0.2 +
      clamp(demand) * 0.2 +
      clamp(spec) * 0.2 +
      clamp(legal) * 0.15 +
      clamp(qa) * 0.1 +
      clamp(commercial) * 0.15,
  );
  let status: BuyerReadiness['status'] = 'In progress';
  if (m.pilot.status === 'passed' && m.level >= 3) status = 'Production';
  else if (m.pilot.status === 'in_progress') status = 'Pilot live';
  else if (total >= 70 && m.company.kycStatus === 'passed' && legal >= 80) status = 'Ready for pilot';
  else if (total < 35) status = 'Needs attention';
  return {
    company: clamp(company),
    demand: clamp(demand),
    spec: clamp(spec),
    legal: clamp(legal),
    qa: clamp(qa),
    commercial: clamp(commercial),
    total,
    status,
  };
}

export function classifyBuyer(m: BuyerMemory): BuyerLevel {
  const legalOk = m.legal.items.filter((i) => i.accepted).length >= 12;
  if (m.pilot.status === 'passed' && legalOk && m.company.kycStatus === 'passed' && /exclusive|partner|sla/i.test(m.status)) {
    return 5;
  }
  if (m.pilot.status === 'passed' && legalOk && m.level >= 3 && (m.commercial.acceptancePct || 0) >= 90) return 4;
  if (m.pilot.status === 'passed' && legalOk && m.company.kycStatus === 'passed') return 3;
  if (m.pilot.status === 'in_progress') return 2;
  if (m.company.kycStatus === 'passed' && legalOk) return 1;
  if (m.company.kycStatus === 'passed') return 1;
  return 0;
}

export function buildBuyerTodos(m: BuyerMemory): TodoItemB[] {
  const items: TodoItemB[] = [];
  if (m.company.kycStatus !== 'passed') {
    items.push({
      id: 'verify',
      title: 'Complete company verification',
      reason: 'Missing credential on Company Memory',
      priority: 'now',
      system: 'IdentityOS · Buyer',
      unlocks: 'Unlocks B1 Verified — can create a pilot request',
    });
  }
  if (!m.demand.uselessIf) {
    items.push({
      id: 'u16',
      title: 'Name what would make the dataset useless',
      reason: 'U16 is the filter that stops wrong collection',
      priority: 'now',
      system: 'DemandOS',
      unlocks: 'Unlocks a spec that contributors can actually shoot',
    });
  }
  if (!m.demand.spec.resolution || !m.demand.spec.mount) {
    items.push({
      id: 'spec',
      title: 'Lock S01–S05 on the spec sheet',
      reason: 'Resolution, fps, codec, mount and angle are the contributor match filters',
      priority: 'now',
      system: 'SpecOS',
      unlocks: 'Unlocks contributor matching — 4K60 will not match 1080p30',
    });
  }
  if (!m.demand.request.name) {
    items.push({
      id: 'task',
      title: 'Build the first request',
      reason: 'No task name on Demand Memory',
      priority: 'now',
      system: 'RequestOS',
      unlocks: 'Unlocks the 10-video / 7-day pilot against a real brief',
    });
  }
  if (m.legal.items.filter((i) => i.accepted).length < 12) {
    items.push({
      id: 'legal',
      title: 'Complete legal toggles',
      reason: 'L01–L16 are split — not one checkbox',
      priority: 'now',
      system: 'RightsOS',
      unlocks: 'Unlocks NDA/DPA gate for sample share and B1',
    });
  }
  if (m.pilot.status === 'not_started') {
    items.push({
      id: 'pilot',
      title: 'Run the 10-video / 7-day pilot',
      reason: 'No pilot = no production. Fixed spec, fixed price.',
      priority: 'now',
      system: 'PilotOS',
      unlocks: 'Unlocks B3 Qualified Buyer and the live pipeline — not a £50k Day-1 order',
    });
  }
  if (m.commercial.status !== 'connected') {
    items.push({
      id: 'pay',
      title: 'Connect a payment method',
      reason: 'Pilot invoices need an approver and a method',
      priority: 'soon',
      system: 'PayoutOS',
      unlocks: 'Unlocks pilot settlement — connecting a method is not a volume forecast',
    });
  }
  return items;
}

export function levelLineB(m: BuyerMemory) {
  return LEVEL_LABEL_B[m.level];
}
