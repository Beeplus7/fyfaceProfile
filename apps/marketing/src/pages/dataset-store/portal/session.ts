export type PortalSide = 'demand' | 'supply' | 'control';

export type PortalSession = {
  email: string;
  name: string;
  sides: PortalSide[];
  primary: PortalSide;
  demo: boolean;
};

const SESSION_KEY = 'px_exchange_portal';
const ONBOARD_KEY = (side: PortalSide) => `px_exchange_onboard_${side}`;

export const SIDES: {
  id: PortalSide;
  n: string;
  code: string;
  title: string;
  audience: string;
  who: string;
  jobs: string[];
  href: string;
  tone: 'yellow' | 'lime' | 'dark';
}[] = [
  {
    id: 'demand',
    n: '01',
    code: 'DEMAND',
    title: 'Enterprise buyers',
    audience: 'AI companies, robotics developers, research laboratories, universities and technology companies.',
    who: 'Side 1 · Demand',
    jobs: [
      'Explore and search datasets.',
      'Request dataset access and custom collection.',
      'Manage quotations, licences and purchases.',
      'Track orders and download approved datasets.',
    ],
    href: '/dataset-store/portal/demand',
    tone: 'yellow',
  },
  {
    id: 'supply',
    n: '02',
    code: 'SUPPLY',
    title: 'Content creators and data contributors',
    audience:
      'Tradespeople, mechanics, cooks, cleaners, construction workers, craftspeople and other people who can record real-world tasks.',
    who: 'Side 2 · Supply',
    jobs: [
      'Register as a contributor.',
      'Discover available capture tasks.',
      'Follow MICA guided recording instructions.',
      'Upload and submit task sequences.',
      'Track quality approval and eligible earnings.',
      'Manage consent and commercial licensing permissions.',
    ],
    href: '/dataset-store/portal/supply',
    tone: 'lime',
  },
  {
    id: 'control',
    n: '03',
    code: 'CONTROL',
    title: 'MyFace administrators',
    audience: 'Internal operational, commercial and data governance team.',
    who: 'Side 3 · Platform control',
    jobs: [
      'Manage buyers and contributors.',
      'Approve submissions and quality reviews.',
      'Manage datasets, licences and pricing.',
      'Manage payments and contributor earnings.',
      'Monitor marketplace performance.',
    ],
    href: '/dataset-store/portal/control',
    tone: 'dark',
  },
];

export function loadPortalSession(): PortalSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as PortalSession) : null;
  } catch {
    return null;
  }
}

export function savePortalSession(session: PortalSession) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearPortalSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function enterPortalDemo(side: PortalSide, name = 'Exchange member', email = 'demo@exchange.local') {
  const prev = loadPortalSession();
  const sides = Array.from(new Set([...(prev?.sides || []), side]));
  const session: PortalSession = {
    email: prev?.email || email,
    name: prev?.name || name,
    sides,
    primary: side,
    demo: true,
  };
  savePortalSession(session);
  return session;
}

export function loadOnboarding(side: PortalSide): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(ONBOARD_KEY(side)) || '{}');
  } catch {
    return {};
  }
}

export function saveOnboarding(side: PortalSide, answers: Record<string, unknown>) {
  localStorage.setItem(ONBOARD_KEY(side), JSON.stringify(answers));
}

export function isOnboardingDone(side: PortalSide) {
  return loadOnboarding(side).__done === true;
}

export function markOnboardingDone(side: PortalSide, answers: Record<string, unknown>) {
  saveOnboarding(side, { ...answers, __done: true, completedAt: new Date().toISOString() });
}

export function roomPath(side: PortalSide) {
  return SIDES.find((s) => s.id === side)?.href || '/dataset-store/portal';
}
