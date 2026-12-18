export type Lang = 'en' | 'yo' | 'sw' | 'pcm';

export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'yo', label: 'Yoruba' },
  { id: 'sw', label: 'Swahili' },
  { id: 'pcm', label: 'Pidgin' },
];

type Copy = {
  timeline: string;
  where: string;
  whereBody: string;
  notFilm: string;
  help: string;
  back: string;
  next: string;
  understand: string;
  finished: string;
  looksGood: string;
  send: string;
  locked: string;
  lockedBody: string;
  bot1: string;
  bot2: string;
  bot3: string;
  bot4: string;
  bot5: string;
  s1title: string;
  s2title: string;
  s2sub: string;
  s3title: string;
  s4title: string;
  s5title: string;
  showHow: string;
  tickAll: string;
  howText: string;
  record: string;
  pause: string;
  resume: string;
  stop: string;
  nextStep: string;
  filmed: string;
  good: string;
  voice: string;
  voiceHint: string;
  saveNote: string;
  saved: string;
  sendNote: string;
  sent: string;
  nextTitle: string;
  backTasks: string;
  another: string;
  summary: string;
  filmedTime: string;
  steps: string;
  pay: string;
  helpTitle: string;
  helpText: string;
  micaHi: string;
  youMake: (pay: number) => string;
  deadline: (d: string) => string;
  stepOf: (n: number) => string;
};

export const COPY: Record<Lang, Copy> = {
  en: {
    timeline: 'Production TIMELINE',
    where: 'Upload + Pipeline — Where is my video?',
    whereBody: 'Your video is safe. Original is never changed.',
    notFilm: 'What NOT to film',
    help: 'Help',
    back: 'Back',
    next: 'Next →',
    understand: 'I understand — Next →',
    finished: 'I finished filming →',
    looksGood: 'Looks good — Next →',
    send: 'SEND MY VIDEO →',
    locked: 'Production Wizard locked — Finish MICA Pre-Recording Chat to unlock',
    lockedBody: 'Timeline locked until MICA chat is done.',
    bot1: 'I will walk you through this task in small steps. I will show you each one.',
    bot2: 'Put the phone on your chest. Can you see your hands?',
    bot3: 'Now film this step. Press the big record button. Talk small about what you are doing.',
    bot4: 'Let’s watch together. Is the start clean? Is the end clean?',
    bot5: 'You did well! Press Send. I will check it and tell you if we need another try.',
    s1title: 'What will you film?',
    s2title: 'Check your camera',
    s2sub: '30 seconds',
    s3title: 'Film now',
    s4title: 'Watch & Trim',
    s5title: 'Send',
    showHow: 'Show me how',
    tickAll: 'Tick all 4 to continue. Need help? Tap Show me how.',
    howText: 'Stand the phone on your chest or on a box. Point it down at your hands. Keep your face out of the picture. Work in bright light.',
    record: 'RECORD',
    pause: 'Pause',
    resume: 'Continue',
    stop: 'Stop',
    nextStep: 'Next Step →',
    filmed: 'You filmed:',
    good: 'Good!',
    voice: 'Add your voice note',
    voiceHint: 'What did you do in this step?',
    saveNote: 'Save note',
    saved: 'Note saved.',
    sendNote: 'Original is kept safe. We never change your original.',
    sent: 'Sent! Well done.',
    nextTitle: 'What happens next?',
    backTasks: 'Back to My Tasks',
    another: 'Film Another Task',
    summary: 'Summary',
    filmedTime: 'Time filmed',
    steps: 'Steps',
    pay: 'Eligible if it passes',
    helpTitle: 'Ask MICA',
    helpText: 'MICA walks with you, one step at a time. If you are stuck, go back one step. Your original video is never changed.',
    micaHi: 'Hi, I’m MICA. I will walk with you. One step at a time. No rush.',
    youMake: (pay) => `${pay} MFC eligible — spend-only, never guaranteed, no cash-out`,
    deadline: (d) => `Deadline: Film by ${d}`,
    stepOf: (n) => `Step ${n} of 5`,
  },
  yo: {
    timeline: 'ÀKÓKÒ ÌṢẸ̀DÁ',
    where: 'Ìkójáde + Ìlà — Níbo ni fídíò mi wà?',
    whereBody: 'Fídíò rẹ wà ní ààbò. A kò ní yí àtilẹ̀bá padà.',
    notFilm: 'Ohun tí a kò gbọdọ̀ fíìmù',
    help: 'Ìrànlọ́wọ́',
    back: 'Padà',
    next: 'Tẹ̀síwájú →',
    understand: 'Mo lóye — Tẹ̀síwájú →',
    finished: 'Mo ti parí fíìmù →',
    looksGood: 'Ó dára — Tẹ̀síwájú →',
    send: 'RÁN FÍDÍÒ MI →',
    locked: 'Production Wizard tì — Parí ìbánisọ̀rọ̀ MICA kí ó tó ṣí',
    lockedBody: 'Àkókò kò ní ṣí títí ìbánisọ̀rọ̀ MICA yóò fi parí.',
    bot1: 'Èmi yóò fi ìgbésẹ̀ kékeré hàn ọ́, ọ̀kọ̀ọ̀kan.',
    bot2: 'Fi fóònù sí àyà rẹ. Ṣé o lè rí ọwọ́ rẹ?',
    bot3: 'Fíìmù ìgbésẹ̀ yìí nísinsìnyí. Tẹ bọ́tìnì ńlá. Sọ kékeré ohun tí o ń ṣe.',
    bot4: 'Ẹ jẹ́ ká wo papọ̀. Ṣé ìbẹ̀rẹ̀ mọ́? Ṣé òpin mọ́?',
    bot5: 'O ṣe dáadáa! Tẹ Rán. Èmi yóò ṣàyẹ̀wò rẹ̀.',
    s1title: 'Kí ni o máa fíìmù?',
    s2title: 'Ṣàyẹ̀wò kámẹ́rà rẹ',
    s2sub: 'Ìṣẹ́jú àáyá 30',
    s3title: 'Fíìmù nísinsìnyí',
    s4title: 'Wo & Gé',
    s5title: 'Rán',
    showHow: 'Fi hàn mí',
    tickAll: 'Fi àmì sí gbogbo 4 láti tẹ̀síwájú.',
    howText: 'Fi fóònù sí àyà rẹ tàbí lórí àpótí. Tọ́ka sí ọwọ́ rẹ. Má ṣe fi ojú rẹ hàn. Ṣiṣẹ́ níbi ìmọ́lẹ̀ tó dára.',
    record: 'BẸ̀RẸ̀ FÍÌMÙ',
    pause: 'Dá dúró',
    resume: 'Tẹ̀síwájú',
    stop: 'Dáwọ́ dúró',
    nextStep: 'Ìgbésẹ̀ Tó Kàn →',
    filmed: 'O ti fíìmù:',
    good: 'Ó dára!',
    voice: 'Fi àkọsílẹ̀ ohùn rẹ kún',
    voiceHint: 'Kí ni o ṣe ní ìgbésẹ̀ yìí?',
    saveNote: 'Fi àkọsílẹ̀ pamọ́',
    saved: 'Àkọsílẹ̀ ti wà ní ààbò.',
    sendNote: 'A pa àtilẹ̀bá mọ́. A kò ní yíi padà.',
    sent: 'Ó ti lọ! O ṣe dáadáa.',
    nextTitle: 'Kí ni yóò ṣẹlẹ̀ lẹ́yìn?',
    backTasks: 'Padà sí Àwọn Iṣẹ́ Mi',
    another: 'Fíìmù Iṣẹ́ Mìíràn',
    summary: 'Àkójọ',
    filmedTime: 'Àkókò fíìmù',
    steps: 'Àwọn ìgbésẹ̀',
    pay: 'Ètó tí ó bá wọlé',
    helpTitle: 'Béèrè MICA',
    helpText: 'MICA máa rìn pẹ̀lú rẹ, ìgbésẹ̀ kan ní àkókò kan. Àtilẹ̀bá rẹ kò ní yí padà.',
    micaHi: 'Pẹ̀lẹ́, èmi ni MICA. Èmi yóò rìn pẹ̀lú rẹ. Ìgbésẹ̀ kan ní àkókò kan.',
    youMake: (pay) => `${pay} MFC ètó — spend-only, kò ṣe ìdánilójú, kò sí cash-out`,
    deadline: (d) => `Àkókò ìparí: Fíìmù kí ó tó di ${d}`,
    stepOf: (n) => `Ìgbésẹ̀ ${n} nínú 5`,
  },
  sw: {
    timeline: 'RATIBA YA UZALISHAJI',
    where: 'Pakia + Mstari — Video yangu iko wapi?',
    whereBody: 'Video yako iko salama. Asili haibadiliki kamwe.',
    notFilm: 'Usirekodi nini',
    help: 'Msaada',
    back: 'Nyuma',
    next: 'Endelea →',
    understand: 'Nimeelewa — Endelea →',
    finished: 'Nimemaliza kurekodi →',
    looksGood: 'Inaonekana vizuri — Endelea →',
    send: 'TUMA VIDEO YANGU →',
    locked: 'Production Wizard imefungwa — Maliza mazungumzo ya MICA kufungua',
    lockedBody: 'Ratiba imefungwa hadi mazungumzo ya MICA yamalizike.',
    bot1: 'Nitakuonyesha kazi hii kwa hatua ndogo, moja baada ya nyingine.',
    bot2: 'Weka simu kifuani. Unaweza kuona mikono yako?',
    bot3: 'Sasa rekodi hatua hii. Bonyeza kitufe kikubwa. Sema kidogo unachofanya.',
    bot4: 'Tucheze pamoja. Mwanzo ni safi? Mwisho ni safi?',
    bot5: 'Umefanya vizuri! Bonyeza Tuma. Nitaiangalia.',
    s1title: 'Utarekodi nini?',
    s2title: 'Angalia kamera yako',
    s2sub: 'Sekunde 30',
    s3title: 'Rekodi sasa',
    s4title: 'Tazama na Punguza',
    s5title: 'Tuma',
    showHow: 'Nionyeshe',
    tickAll: 'Weka tiki zote 4 ili kuendelea.',
    howText: 'Weka simu kifuani au kwenye sanduku. Ielekeze mikononi mwako. Usiweke uso wako. Fanya kazi kwenye mwanga mzuri.',
    record: 'REKODI',
    pause: 'Simamisha',
    resume: 'Endelea',
    stop: 'Komesha',
    nextStep: 'Hatua Inayofuata →',
    filmed: 'Uliyerrekodi:',
    good: 'Nzuri!',
    voice: 'Ongeza ujumbe wa sauti',
    voiceHint: 'Ulifanya nini katika hatua hii?',
    saveNote: 'Hifadhi ujumbe',
    saved: 'Ujumbe umehifadhiwa.',
    sendNote: 'Asili inabaki salama. Hatubadilishi asili yako.',
    sent: 'Imetumwa! Vizuri sana.',
    nextTitle: 'Nini kitatokea baadaye?',
    backTasks: 'Rudi kwa Kazi Zangu',
    another: 'Rekodi Kazi Nyingine',
    summary: 'Muhtasari',
    filmedTime: 'Muda uliorekodi',
    steps: 'Hatua',
    pay: 'Stahiki ikipita',
    helpTitle: 'Uliza MICA',
    helpText: 'MICA anatembia nawe, hatua moja kwa wakati. Video yako ya asili haibadiliki.',
    micaHi: 'Habari, mimi ni MICA. Nitakwenda nawe. Hatua moja kwa wakati. Hakuna haraka.',
    youMake: (pay) => `${pay} MFC inastahili — spend-only, haijahakikishwa, hakuna cash-out`,
    deadline: (d) => `Mwisho: Rekodi kabla ya ${d}`,
    stepOf: (n) => `Hatua ${n} kati ya 5`,
  },
  pcm: {
    timeline: 'PRODUCTION TIMELINE',
    where: 'Upload + Pipeline — Where my video dey?',
    whereBody: 'Your video dey safe. Original no go ever change.',
    notFilm: 'Wetin you no go film',
    help: 'Help',
    back: 'Back',
    next: 'Next →',
    understand: 'I understand — Next →',
    finished: 'I don finish film →',
    looksGood: 'E good — Next →',
    send: 'SEND MY VIDEO →',
    locked: 'Production Wizard lock — Finish MICA chat before e go open',
    lockedBody: 'Timeline lock until MICA chat don finish.',
    bot1: 'I go show you this work small small, one step at a time.',
    bot2: 'Put phone for your chest. You fit see your hands?',
    bot3: 'Now film this step. Press the big record button. Talk small wetin you dey do.',
    bot4: 'Make we watch am together. Start clean? End clean?',
    bot5: 'You try well! Press Send. I go check am.',
    s1title: 'Wetin you go film?',
    s2title: 'Check your camera',
    s2sub: '30 seconds',
    s3title: 'Film now',
    s4title: 'Watch & Trim',
    s5title: 'Send',
    showHow: 'Show me how',
    tickAll: 'Tick all 4 to continue.',
    howText: 'Put phone for chest or for box. Point am for your hands. No put face. Work for bright light.',
    record: 'RECORD',
    pause: 'Pause',
    resume: 'Continue',
    stop: 'Stop',
    nextStep: 'Next Step →',
    filmed: 'You film:',
    good: 'Good!',
    voice: 'Add your voice note',
    voiceHint: 'Wetin you do for this step?',
    saveNote: 'Save note',
    saved: 'Note don save.',
    sendNote: 'Original dey safe. We no go change am.',
    sent: 'Sent! Well done.',
    nextTitle: 'Wetin go happen next?',
    backTasks: 'Back to My Tasks',
    another: 'Film Another Task',
    summary: 'Summary',
    filmedTime: 'Time you film',
    steps: 'Steps',
    pay: 'Eligible if e pass',
    helpTitle: 'Ask MICA',
    helpText: 'MICA go waka with you, one step at a time. Your original video no go change.',
    micaHi: 'How far, I be MICA. I go waka with you. One step at a time. No rush.',
    youMake: (pay) => `${pay} MFC eligible — spend-only, never guaranteed, no cash-out`,
    deadline: (d) => `Deadline: Film before ${d}`,
    stepOf: (n) => `Step ${n} of 5`,
  },
};

export const Q_TEXT: Record<number, string> = {
  0: 'Can I guide you through this whole production? I will remind you what to film, check your video, and help edit it for final production.',
  1: 'What task are you filming today?',
  2: 'Where are you filming?',
  3: 'How will you film?',
  4: 'How many minutes do you think this will take?',
  5: 'What steps will you do? Tap a step to keep or remove it. Add your own step below.',
  6: 'What tools will you use? Tap all that apply.',
  7: 'Lighting + Sound: Is light good? Can we hear your voice? Tap one for light and one for sound.',
  8: 'Already filmed it? Attach a file here — it stays on this device until you Send.',
  9: 'Here is what I collected. Is this your plan?',
};

export const TOOL_CHIPS = ['Hands', 'Tool', 'Work area', 'Jack', 'Wrench', 'Gloves', 'Torch', 'Phone stand'];
export const LIGHT_CHIPS = ['Light good', 'Light dark', 'Quiet', 'Noisy'] as const;
export const CAMERA_CHECKS = ['Phone on chest', 'I can see my hands', 'Light is good', 'No face in camera'];
export const LOCATIONS = ['Workshop', 'Home', 'Outside', 'Shop'];
export const MOUNT_CHIPS = ['Chest-mount', 'Over-shoulder / friend holds', 'Tripod / phone on stand'];
export const DURATION_CHIPS = ['3-5 min', '5-10 min', '10-15 min', '15+ min'];

export function fmt(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function timelineFor(steps: string[]) {
  return steps.map((title, i) => ({ time: fmt(i * 90), title }));
}
