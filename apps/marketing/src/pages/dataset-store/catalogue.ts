export type ExchangePack = {
  id: string;
  title: string;
  short: string;
  category: string;
  type: string;
  hours: number;
  quality: number;
  location: string;
  languages: string;
  emoji: string;
  gradient: string;
  labels: string[];
  buyers: string;
  description: string;
};

export const EXCHANGE_PACKS: ExchangePack[] = [
  {
    id: 'd1',
    title: 'Tailor sewing — Aso-Ebi + Agbada',
    short: 'Daily household + atelier sewing',
    category: 'Household',
    type: 'First-person POV',
    hours: 500,
    quality: 96,
    location: 'Lagos + Oldham',
    languages: 'Yoruba / Pidgin / English',
    emoji: '🧵',
    gradient: 'linear-gradient(135deg,#8FFF4A,#00E5C0)',
    labels: ['[00:01] hand reaches for towel, folds left to right', '[00:09] needle guides ankara seam, presser foot down'],
    buyers: 'Figure AI · Dyna',
    description: 'Hands-on sewing, pattern cutting and finishing in real ateliers. First-person, task-bounded sequences.',
  },
  {
    id: 'd2',
    title: 'Mechanic EV — BMS diagnostics + battery swap',
    short: 'Vehicle inspection & repair',
    category: 'Automotive',
    type: 'Live Capture',
    hours: 500,
    quality: 97,
    location: 'Manchester',
    languages: 'English / Pidgin',
    emoji: '🔋',
    gradient: 'linear-gradient(135deg,#1A7CFF,#00E5C0)',
    labels: ['[00:01] technician lifts BMS cover with torque driver', '[00:12] multimeter probes cell group, reading checked'],
    buyers: 'Physical Intelligence · Troveo',
    description: 'Workshop inspection, tool handling and EV repair task sequences with hands and tools in frame.',
  },
  {
    id: 'd3',
    title: 'Chef — Jollof, suya + small-chop service',
    short: 'Food handling & kitchen workflows',
    category: 'Food',
    type: 'Recorded',
    hours: 300,
    quality: 95,
    location: 'Lagos',
    languages: 'Yoruba / Hausa / English',
    emoji: '🍲',
    gradient: 'linear-gradient(135deg,#FFE600,#FF8A00)',
    labels: ['[00:01] hand stirs tomato base, steam rises', '[00:08] spoon tastes broth, adjusts seasoning'],
    buyers: 'Scale AI · Encord',
    description: 'Ingredient prep, utensil use, cooking stages and plated service in working kitchens.',
  },
  {
    id: 'd4',
    title: 'Builder — block laying, plaster + scaffold',
    short: 'Woodworking & practical construction',
    category: 'Construction',
    type: 'Live Capture',
    hours: 400,
    quality: 94,
    location: 'Abuja',
    languages: 'Pidgin / English',
    emoji: '🧱',
    gradient: 'linear-gradient(135deg,#FF8A00,#FFE600)',
    labels: ['[00:01] trowel spreads mortar in a straight bed', '[00:10] block set, level checked both ways'],
    buyers: 'Kinetic Blocks · Surge AI',
    description: 'Measuring, laying, assembly and tool-use demonstrations on live sites.',
  },
  {
    id: 'd5',
    title: 'Braider — knotless, cornrows + wig install',
    short: 'Fine motor personal services',
    category: 'Personal services',
    type: 'Recorded',
    hours: 200,
    quality: 96,
    location: 'Oldham',
    languages: 'Igbo / English',
    emoji: '💁',
    gradient: 'linear-gradient(135deg,#00E5C0,#1A7CFF)',
    labels: ['[00:01] fingers part hair into clean sections', '[00:07] braid tension even, feed-in added'],
    buyers: 'Mercor · Defined.ai',
    description: 'Fine-motor styling workflows with strict participant and bystander privacy controls.',
  },
  {
    id: 'd6',
    title: 'Farmer — cassava harvest, peeling + processing',
    short: 'Agriculture field tasks',
    category: 'Agriculture',
    type: 'Recorded',
    hours: 250,
    quality: 93,
    location: 'Accra + Enugu',
    languages: 'Igbo / Pidgin',
    emoji: '🌾',
    gradient: 'linear-gradient(135deg,#8FFF4A,#FFE600)',
    labels: ['[00:01] hand pulls cassava stem, root lifted', '[00:09] peeler removes skin in long strokes'],
    buyers: 'Troveo · Scale AI',
    description: 'Harvest, processing and tool interaction across field and shed environments.',
  },
  {
    id: 'd7',
    title: 'Barber — fades, line-ups + hot-towel shave',
    short: 'Barbering & personal care',
    category: 'Personal services',
    type: 'Live Capture',
    hours: 200,
    quality: 95,
    location: 'Oldham',
    languages: 'English / Yoruba',
    emoji: '💈',
    gradient: 'linear-gradient(135deg,#050505,#1A7CFF)',
    labels: ['[00:01] clipper moves upward, fade blended', '[00:08] razor defines hairline, brush clears'],
    buyers: 'Dyna · Figure AI',
    description: 'Clipper, comb and razor sequences — privacy-reviewed first-person capture.',
  },
  {
    id: 'd13',
    title: 'Cleaning and workplace maintenance',
    short: 'Domestic and workplace cleaning',
    category: 'Cleaning',
    type: 'Task sequence',
    hours: 180,
    quality: 94,
    location: 'Manchester + Lagos',
    languages: 'English / Pidgin',
    emoji: '🧹',
    gradient: 'linear-gradient(135deg,#087e83,#21d5b1)',
    labels: ['[00:01] cloth wipes worktop left to right', '[00:08] mop pushed in overlapping lanes'],
    buyers: 'Encord · Surge AI',
    description: 'Surface cleaning, equipment handling, room preparation and maintenance activities.',
  },
];

export const DEMO_REELS = EXCHANGE_PACKS.slice(0, 5);
