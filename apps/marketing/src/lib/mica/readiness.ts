import type { ContributorMemory, ContributorLevel, TodoItem } from './types';
import { LEVEL_LABEL } from './types';
import { withUnlocks } from './matching';

export type Readiness = {
  identity: number;
  competency: number;
  equipment: number;
  environment: number;
  knowledge: number;
  practical: number;
  total: number;
  status: 'Ready for final approval' | 'In progress' | 'Needs attention';
  gates: { privacy: boolean; safety: boolean; identity: boolean; permissions: boolean };
};

export function scoreReadiness(m: ContributorMemory): Readiness {
  const identity = m.identity.kycStatus === 'passed' ? 95 : m.identity.email ? 40 : 10;
  const competency =
    (m.skills.profession ? 40 : 0) +
    (m.skills.years ? 15 : 0) +
    (m.skills.completeTask ? 25 : 0) +
    (m.skills.categories.length ? 20 : 0);
  const equipment =
    (m.equipment.smartphone || m.equipment.actionCamera ? 40 : 10) +
    (m.equipment.chestMount || m.equipment.headMount ? 25 : 10) +
    (Object.keys(m.equipment.auto).length ? 25 : 0) +
    (m.equipment.acceptMyfaceGear ? 10 : 0);
  const environment =
    (m.environment.recordWhere ? 30 : 0) +
    (m.environment.permission ? 40 : 0) +
    (m.environment.avoidConfidential ? 20 : 0) +
    (m.environment.illuminated ? 10 : 0);
  const mods = Object.values(m.quality.modules);
  const knowledge = mods.length
    ? Math.round((mods.filter((x) => x.done).length / 6) * 60 + (m.quality.knowledge.correct / 8) * 40)
    : m.quality.knowledge.answered
      ? Math.round((m.quality.knowledge.correct / 8) * 100)
      : 0;
  const practical = m.quality.practical.total ?? 0;
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const total = Math.round(
    clamp(identity) * 0.15 +
      clamp(competency) * 0.15 +
      clamp(equipment) * 0.15 +
      clamp(environment) * 0.1 +
      clamp(knowledge) * 0.15 +
      clamp(practical) * 0.3,
  );
  const gates = {
    identity: m.identity.kycStatus === 'passed',
    permissions: m.environment.permission === true && m.consents.items.filter((i) => i.accepted).length >= 16,
    privacy: m.quality.practical.gates.privacy !== 'fail' && m.consents.items.find((i) => i.id === 'C08')?.accepted === true,
    safety: m.quality.practical.gates.safety !== 'fail' && m.consents.items.find((i) => i.id === 'C12')?.accepted === true,
  };
  let status: Readiness['status'] = 'In progress';
  if (total >= 80 && gates.identity && gates.permissions) status = 'Ready for final approval';
  if (total < 45 || m.identity.adult === false) status = 'Needs attention';
  return {
    identity: clamp(identity),
    competency: clamp(competency),
    equipment: clamp(equipment),
    environment: clamp(environment),
    knowledge: clamp(knowledge),
    practical: clamp(practical),
    total,
    status,
    gates,
  };
}

export function classify(m: ContributorMemory): ContributorLevel {
  const r = scoreReadiness(m);
  if (r.practical >= 92 && r.total >= 90 && m.level >= 3) return 4;
  if (m.quality.practical.status === 'pass' && r.gates.permissions && m.level >= 2) return 3;
  if (m.quality.knowledge.correct >= 6 && Object.values(m.quality.modules).filter((x) => x.done).length >= 6) return 2;
  if (m.identity.kycStatus === 'passed') return 1;
  return 0;
}

export function buildTodos(m: ContributorMemory): TodoItem[] {
  const items: TodoItem[] = [];
  if (m.identity.kycStatus !== 'passed') {
    items.push({
      id: 'kyc',
      title: 'Complete identity verification',
      reason: 'Missing credential on Identity Memory',
      priority: 'now',
      system: 'IdentityOS',
    });
  }
  if (!m.equipment.auto.camera) {
    items.push({
      id: 'cam',
      title: 'Run equipment test',
      reason: 'Camera not assessed on this device',
      priority: 'now',
      system: 'CaptureOS · MICA',
    });
  }
  if (Object.values(m.quality.modules).filter((x) => x.done).length < 6) {
    items.push({
      id: 'train',
      title: 'Complete Visual Training Academy',
      reason: 'Incomplete training blocks commercial matching',
      priority: 'now',
      system: 'AcademyOS',
    });
  }
  if (!m.environment.permission) {
    items.push({
      id: 'perm',
      title: 'Confirm recording rights',
      reason: 'Missing permissions on Environment Memory',
      priority: 'now',
      system: 'RightsOS',
    });
  }
  if (m.payment.status !== 'connected') {
    items.push({
      id: 'pay',
      title: 'Complete payment setup',
      reason: 'Outstanding payout method — no forecast attached',
      priority: 'soon',
      system: 'PayoutOS',
    });
  }
  if (m.quality.practical.status === 'fail' || m.quality.practical.status === 'review') {
    items.push({
      id: 'qa',
      title: 'Review quality feedback',
      reason: 'QA issue on the practical gate',
      priority: 'now',
      system: 'QualityOS',
    });
  }
  return withUnlocks(items);
}

export function levelLine(m: ContributorMemory) {
  return LEVEL_LABEL[m.level];
}
