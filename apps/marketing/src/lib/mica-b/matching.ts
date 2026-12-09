import type { ContributorMemory } from '../mica/types';
import type { BuyerMemory, SpecFilter } from './types';

function slug(v: string) {
  return v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** S01–S05 become filter tags that must match contributor equipment / mounts. */
export function buildSpecFilters(m: BuyerMemory): SpecFilter[] {
  const s = m.demand.spec;
  const tags: SpecFilter[] = [];
  if (s.resolution && !/^mixed$/i.test(s.resolution)) {
    tags.push({ id: `spec.resolution.${slug(s.resolution)}`, label: s.resolution, group: 'resolution' });
  }
  if (s.frameRate) {
    tags.push({ id: `spec.fps.${slug(s.frameRate)}`, label: s.frameRate, group: 'fps' });
  }
  if (s.codec) {
    tags.push({ id: `spec.codec.${slug(s.codec)}`, label: s.codec, group: 'codec' });
  }
  if (s.mount === 'Chest-mount') {
    tags.push({ id: 'equip.mount.chest', label: 'Chest mount', group: 'mount' });
  } else if (s.mount === 'Head-mount') {
    tags.push({ id: 'equip.mount.head', label: 'Head mount', group: 'mount' });
  } else if (s.mount === 'Either') {
    tags.push({ id: 'equip.mount', label: 'Chest or head mount', group: 'mount' });
  } else if (s.mount === 'Both') {
    tags.push({ id: 'equip.mount.chest', label: 'Chest mount', group: 'mount' });
    tags.push({ id: 'equip.mount.head', label: 'Head mount', group: 'mount' });
  }
  if (s.angle) {
    tags.push({ id: `spec.angle.${slug(s.angle)}`, label: s.angle, group: 'angle' });
  }
  return tags;
}

function hay(c: ContributorMemory) {
  return `${c.equipment.resolutions || ''} ${c.equipment.frameRates || ''} ${c.equipment.formats || ''}`.toLowerCase();
}

export type SpecMatch = {
  ok: boolean;
  missing: { id: string; label: string }[];
  met: { id: string; label: string }[];
};

export function matchContributorSpec(buyer: BuyerMemory, c: ContributorMemory): SpecMatch {
  const missing: { id: string; label: string }[] = [];
  const met: { id: string; label: string }[] = [];
  const s = buyer.demand.spec;
  const h = hay(c);

  const res = s.resolution;
  if (res && !/^mixed$/i.test(res)) {
    const hit =
      /4k|2160/i.test(res) ? /4k|2160/.test(h) || /4k|2160/i.test(String(c.equipment.resolutions || '')) :
      /1080/i.test(res) ? /1080|4k|2160/.test(h) || c.equipment.smartphone === true :
      /720/i.test(res) ? true : Boolean(c.equipment.smartphone || c.equipment.actionCamera);
    (hit ? met : missing).push({ id: `spec.resolution.${slug(res)}`, label: `Resolution ${res}` });
  }

  const fps = s.frameRate;
  if (fps) {
    const need = parseInt(fps, 10);
    const has =
      /120/.test(h) ? 120 : /60/.test(h) ? 60 : /30/.test(h) ? 30 : c.equipment.smartphone ? 30 : 0;
    (need && has >= need ? met : missing).push({ id: `spec.fps.${slug(fps)}`, label: `Frame rate ${fps}` });
  }

  if (s.mount === 'Chest-mount') {
    (c.equipment.chestMount ? met : missing).push({ id: 'equip.mount.chest', label: 'Chest mount' });
  } else if (s.mount === 'Head-mount') {
    (c.equipment.headMount ? met : missing).push({ id: 'equip.mount.head', label: 'Head mount' });
  } else if (s.mount === 'Either') {
    (c.equipment.chestMount || c.equipment.headMount ? met : missing).push({
      id: 'equip.mount',
      label: 'Chest or head mount',
    });
  } else if (s.mount === 'Both') {
    (c.equipment.chestMount ? met : missing).push({ id: 'equip.mount.chest', label: 'Chest mount' });
    (c.equipment.headMount ? met : missing).push({ id: 'equip.mount.head', label: 'Head mount' });
  }

  const cat = buyer.demand.request.category;
  if (cat) {
    (c.skills.categories.includes(cat) ? met : missing).push({
      id: `skill.category.${cat}`,
      label: cat,
    });
  }

  const minQa = parseInt(buyer.demand.request.minQa || '', 10);
  if (minQa) {
    const score = c.quality.practical.total ?? 0;
    (score >= minQa ? met : missing).push({ id: 'quality.practical', label: `QA ≥ ${minQa}` });
  }

  if (buyer.demand.request.minLevel) {
    const minLevel = parseInt(buyer.demand.request.minLevel.replace(/\D/g, ''), 10) || 3;
    (c.level >= minLevel ? met : missing).push({ id: `quality.level.L${minLevel}`, label: `L${minLevel}+` });
  }

  return { ok: missing.length === 0, missing, met };
}
