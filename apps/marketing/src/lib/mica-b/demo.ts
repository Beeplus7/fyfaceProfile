import { LEGAL_BANK, emptyBuyer, emptyDemand, type BuyerMemory, type BuyerType } from './types';

function yesLegal(): BuyerMemory['legal'] {
  return {
    items: LEGAL_BANK.map((c) => ({
      ...c,
      accepted: true,
      version: 'v1.0',
      at: '2026-11-02T10:00:00.000Z',
    })),
    licence: 'Non-exclusive',
    trainCommercial: true,
  };
}

function org(
  code: string,
  type: BuyerType,
  patch: Partial<BuyerMemory> & { company: BuyerMemory['company'] },
): BuyerMemory {
  return emptyBuyer({
    id: `demo-b-${code}`,
    code,
    createdAt: '2026-10-01T09:00:00.000Z',
    source: 'local',
    draft: false,
    legal: yesLegal(),
    demand: emptyDemand(),
    ...patch,
    company: { ...patch.company, type },
  });
}

export const BUYER_DEMO: BuyerMemory[] = [
  org('MB-0001', 'robotics', {
    level: 3,
    phase: 10,
    status: 'Qualified Buyer',
    company: {
      legalName: 'Northgrid Robotics Ltd',
      registrationNumber: '13844021',
      country: 'United Kingdom',
      website: 'https://northgrid.example',
      contactName: 'Priya Shah',
      role: 'Head of Data',
      email: 'priya@northgrid.example',
      spendApprover: 'CFO · Amira Khan',
      qaApprover: 'Priya Shah',
      kycStatus: 'passed',
      kycProvider: 'demo-registry',
      type: 'robotics',
    },
    demand: {
      ...emptyDemand(),
      model: 'Egocentric manipulation policy',
      problem: 'Warehouse pick-and-place from first-person video',
      purpose: 'Commercial',
      modelType: 'Robotics / Embodied AI',
      tasks: 'Pick tote · Scan label · Place on belt',
      uselessIf: 'Any face, any customer screen, any blur on the gripper',
      perfectIf: 'Hands, gripper and tote in frame from second 0 to close-out',
      spec: {
        resolution: '1080p',
        frameRate: '30fps',
        codec: 'H.264',
        mount: 'Chest-mount',
        angle: '45° down',
      },
      request: {
        name: 'Warehouse tote pick — ambient light',
        category: 'Logistics',
        minLevel: 'L3',
        minQa: '90',
        collection: 'Remote',
      },
    },
    qa: { threshold: '90', samplePct: '100%', delivery: 'S3' },
    commercial: { status: 'connected', pricing: 'Per video', spendDemo: 'Pilot only', acceptancePct: 94, method: 'Invoice' },
    pilot: { status: 'passed', videos: 10, days: 7, result: '8/10 accepted · spec tightened on FOV' },
  }),
  org('MB-0002', 'research', {
    level: 1,
    phase: 5,
    status: 'DPA pending',
    company: {
      legalName: 'University of Oldham Vision Lab',
      country: 'United Kingdom',
      contactName: 'Dr. Helen Okoye',
      role: 'PI',
      email: 'h.okoye@uol.example',
      kycStatus: 'passed',
      type: 'research',
    },
    demand: {
      ...emptyDemand(),
      model: 'Action recognition baseline',
      purpose: 'Research',
      modelType: 'Vision',
      spec: { resolution: '1080p', mount: 'Either' },
      request: { category: 'Cooking' },
    },
    commercial: { status: 'not_started' },
    pilot: { status: 'not_started', videos: 10, days: 7 },
  }),
  org('MB-0003', 'enterprise', {
    level: 2,
    phase: 8,
    status: 'Pilot in progress',
    company: {
      legalName: 'Vexo Assembly Ltd',
      country: 'United Kingdom',
      contactName: 'James Okafor',
      role: 'Ops Director',
      email: 'james@vexo.example',
      kycStatus: 'passed',
      spendApprover: 'James Okafor',
      qaApprover: 'Shift lead · Ruth',
      type: 'enterprise',
    },
    demand: {
      ...emptyDemand(),
      model: 'Station SOP compliance',
      purpose: 'Internal',
      enterpriseNotes: 'Need SOP step IDs on metadata',
      spec: { resolution: '1080p', frameRate: '30fps', mount: 'Chest-mount', angle: '45° down' },
      request: { name: 'Torque sequence — station 4', category: 'Manufacturing', minQa: '85' },
    },
    commercial: { status: 'connected', pilotBudget: 'Fixed pilot', method: 'Invoice' },
    pilot: { status: 'in_progress', videos: 10, days: 7, startedAt: '2026-12-02T09:00:00.000Z' },
  }),
  org('MB-0004', 'foundation', {
    level: 0,
    phase: 1,
    status: 'Registered',
    draft: true,
    company: {
      legalName: 'Lattice Weights',
      country: 'United States',
      contactName: 'Sam Reed',
      email: 'sam@lattice.example',
      kycStatus: 'not_started',
      type: 'foundation',
    },
    demand: emptyDemand(),
    legal: { items: LEGAL_BANK.map((c) => ({ ...c, accepted: false, version: 'v1.0' })) },
    commercial: { status: 'not_started' },
    pilot: { status: 'not_started', videos: 10, days: 7 },
  }),
];
