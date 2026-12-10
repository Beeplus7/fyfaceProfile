import {
  emptyBuyerDecision,
  emptyGate,
  emptyHumanQa,
  passGates,
  pendingGates,
  type AutoQa,
  type Os06MandatoryGates,
  type Os06Status,
  type Os06Verdict,
  type QaReview,
} from './schema';

function parts(n: number[]): Omit<AutoQa, 'verdict' | 'autoNotes' | 'total'> & { total: number } {
  const [framing, completeness, handTool, clarity, stability, lighting, technical, metadata, adherence] = n;
  const total = n.reduce((a, b) => a + b, 0);
  return { framing, completeness, handTool, clarity, stability, lighting, technical, metadata, adherence, total };
}

function mk(opts: {
  id: string;
  videoId: string;
  taskId: string;
  taskName: string;
  code: string;
  contributorId: string;
  status: Os06Status;
  nums: number[];
  verdict: Os06Verdict;
  gates: Os06MandatoryGates;
  qaMin: number;
  hoursAgo: number;
  duration: string;
  extra?: Partial<QaReview>;
}): QaReview {
  const scored = parts(opts.nums);
  const createdAt = new Date(Date.now() - opts.hoursAgo * 3600000).toISOString();
  return {
    id: opts.id,
    pipelineVideoId: `pipe-${opts.videoId}`,
    videoId: opts.videoId,
    taskId: opts.taskId,
    taskName: opts.taskName,
    contributorId: opts.contributorId,
    contributorCode: opts.code,
    studioSessionId: '',
    autoQa: {
      ...scored,
      verdict: opts.verdict,
      autoNotes: `Seed ${opts.videoId} ${scored.total}/100 vs QA min ${opts.qaMin}. Mock scorer.`,
    },
    qaMin: opts.qaMin,
    mandatoryGates: opts.gates,
    humanQa: emptyHumanQa(),
    buyerDecision: emptyBuyerDecision(),
    status: opts.status,
    version: 1,
    meta: {
      resolution: opts.taskId === 'TB-003' ? '3840 × 2160' : '1920 × 1080',
      fps: opts.taskId === 'TB-003' ? 30 : 60,
      codec: opts.taskId === 'TB-003' ? 'H.265' : 'H.264',
      duration: opts.duration,
      checksum: 'MATCH',
    },
    createdAt,
    updatedAt: createdAt,
    ...opts.extra,
  };
}

const pass = passGates();
const pending = pendingGates();

/** 3 AutoQA + 4 HumanQA + 2 BuyerQA + VID-1015 Privacy Fail. Packaged / Reshoot extras match the existing UI. */
export const SEED_REVIEWS: QaReview[] = [
  mk({
    id: 'qa-2001',
    videoId: 'VID-2001',
    taskId: 'TB-001',
    taskName: 'Jollof Rice — Market to Pot',
    code: 'MF-0001',
    contributorId: 'c-mf-0001',
    status: 'AutoQA',
    nums: [19, 18, 14, 9, 9, 5, 9, 4, 5],
    verdict: 'Pass',
    gates: pending,
    qaMin: 90,
    hoursAgo: 2.2,
    duration: '03:12',
  }),
  mk({
    id: 'qa-2002',
    videoId: 'VID-2002',
    taskId: 'TB-002',
    taskName: 'Brake Pad Change — Front Axle',
    code: 'MF-0002',
    contributorId: 'c-mf-0002',
    status: 'AutoQA',
    nums: [18, 17, 12, 9, 8, 4, 9, 5, 6],
    verdict: 'Review',
    gates: pending,
    qaMin: 88,
    hoursAgo: 3,
    duration: '04:05',
  }),
  mk({
    id: 'qa-2003',
    videoId: 'VID-2003',
    taskId: 'TB-003',
    taskName: 'Ankara Wrap — Full Sew',
    code: 'MF-0003',
    contributorId: 'c-mf-0003',
    status: 'AutoQA',
    nums: [20, 19, 14, 10, 9, 5, 9, 4, 4],
    verdict: 'Pass',
    gates: pending,
    qaMin: 92,
    hoursAgo: 1.8,
    duration: '05:22',
  }),
  mk({
    id: 'qa-2004',
    videoId: 'VID-2004',
    taskId: 'TB-001',
    taskName: 'Hair Braiding — Cornrows',
    code: 'MF-0004',
    contributorId: 'c-mf-0004',
    status: 'HumanQA',
    nums: [19, 18, 13, 9, 9, 5, 9, 4, 5],
    verdict: 'Pass',
    gates: pass,
    qaMin: 90,
    hoursAgo: 5.5,
    duration: '04:48',
  }),
  mk({
    id: 'qa-2005',
    videoId: 'VID-2005',
    taskId: 'TB-002',
    taskName: 'Solar Panel — Roof Mount',
    code: 'MF-0005',
    contributorId: 'c-mf-0005',
    status: 'HumanQA',
    nums: [18, 18, 13, 9, 8, 4, 9, 5, 5],
    verdict: 'Review',
    gates: pass,
    qaMin: 88,
    hoursAgo: 6,
    duration: '03:57',
  }),
  mk({
    id: 'qa-2006',
    videoId: 'VID-2006',
    taskId: 'TB-001',
    taskName: 'Cassava Processing — Grating',
    code: 'MF-0006',
    contributorId: 'c-mf-0006',
    status: 'HumanQA',
    nums: [19, 17, 13, 9, 9, 4, 9, 5, 5],
    verdict: 'Pass',
    gates: pass,
    qaMin: 90,
    hoursAgo: 4.3,
    duration: '02:58',
  }),
  mk({
    id: 'qa-2007',
    videoId: 'VID-2007',
    taskId: 'TB-002',
    taskName: 'Motorbike Service — Oil + Chain',
    code: 'MF-0007',
    contributorId: 'c-mf-0007',
    status: 'HumanQA',
    nums: [17, 17, 12, 9, 8, 4, 9, 5, 6],
    verdict: 'Review',
    gates: pending,
    qaMin: 88,
    hoursAgo: 7.2,
    duration: '03:33',
  }),
  mk({
    id: 'qa-2008',
    videoId: 'VID-2008',
    taskId: 'TB-003',
    taskName: 'Beadwork — Bridal Set',
    code: 'MF-0008',
    contributorId: 'c-mf-0008',
    status: 'BuyerQA',
    nums: [19, 19, 14, 9, 9, 5, 9, 4, 5],
    verdict: 'Pass',
    gates: pass,
    qaMin: 92,
    hoursAgo: 9.4,
    duration: '04:11',
  }),
  mk({
    id: 'qa-2009',
    videoId: 'VID-2009',
    taskId: 'TB-002',
    taskName: 'Welding — Gate Frame',
    code: 'MF-0009',
    contributorId: 'c-mf-0009',
    status: 'BuyerQA',
    nums: [18, 18, 13, 9, 9, 5, 8, 5, 5],
    verdict: 'Pass',
    gates: pass,
    qaMin: 88,
    hoursAgo: 8.7,
    duration: '03:41',
  }),
  mk({
    id: 'qa-1015',
    videoId: 'VID-1015',
    taskId: 'TB-001',
    taskName: 'Street Food — Night Market',
    code: 'MF-0015',
    contributorId: 'c-mf-0015',
    status: 'HumanQA',
    nums: [20, 20, 15, 10, 10, 5, 10, 5, 0],
    verdict: 'Review',
    gates: {
      privacy: emptyGate('Fail', 'Unconsented bystander face visible at 01:12. Face must be removed or shot reframed.'),
      safety: emptyGate('Pass', 'No unsafe action observed.'),
      integrity: emptyGate('Pass', 'No staging found.'),
      commercialPermissions: emptyGate('Pass', 'Permissions confirmed.'),
    },
    qaMin: 90,
    hoursAgo: 11,
    duration: '02:47',
    extra: {
      autoQa: {
        framing: 20,
        completeness: 20,
        handTool: 15,
        clarity: 10,
        stability: 10,
        lighting: 5,
        technical: 10,
        metadata: 5,
        adherence: 0,
        total: 95,
        verdict: 'Pass',
        autoNotes: 'VID-1015 scores 95 but Privacy Fail blocks Accept. Fail is not a low score.',
      },
    },
  }),
];
