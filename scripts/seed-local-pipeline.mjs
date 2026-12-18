#!/usr/bin/env node
/** Seed one saved pipeline row for local My Journey demo (file store only). */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const code = (process.argv[2] || 'MF-0001').trim();
const storePath = process.env.PIPELINE_FILE_STORE || join(root, 'server/.pipeline-dev.json');
const pipelineId = 'c0ffee00-0001-4000-8000-000000000001';
const now = new Date().toISOString();
const recorded = 11 * 60 + 24;

const data = {
  tasks: [
    {
      id: pipelineId,
      task_id: 'TB-001',
      task_name: 'Make Jollof Rice — Full Sequence',
      contributor_id: 'seed-contrib-001',
      contributor_code: code,
      buyer_id: 'seed-buyer-kitchen',
      project_ref: `PRJ-TB-001-${code}`,
      status: 'capture_paused',
      current_os: '05',
      target_minutes: 18,
      recorded_seconds: recorded,
      paused_at_seconds: recorded,
      paused_label: 'Paused at 11:24',
      last_saved_at: now,
      accepted_at: now,
      is_test: false,
      created_at: now,
      updated_at: now,
      brief_payload: {
        taskName: 'Make Jollof Rice — Full Sequence',
        skill: 'Cooking',
        techSpec: { mount: 'Chest', angle: '45° down' },
      },
    },
  ],
  events: [
    {
      id: 'e1',
      pipeline_task_id: pipelineId,
      from_os: '04',
      to_os: '05',
      event_type: 'accepted',
      actor: 'contributor',
      payload: { task_id: 'TB-001' },
      created_at: now,
    },
    {
      id: 'e2',
      pipeline_task_id: pipelineId,
      from_os: '05',
      to_os: '05',
      event_type: 'save',
      actor: 'contributor',
      payload: { stage: 'capture_paused', paused_at: recorded },
      created_at: now,
    },
  ],
  progress: {
    [pipelineId]: {
      stage: 'capture_paused',
      left_items: [
        { id: 'simmer', label: 'Simmer & steam segment' },
        { id: 'plate', label: 'Plate & finish' },
      ],
      done_items: ['Prep ingredients', 'Heat oil & blend base', 'Add rice & stock'],
      editing_notes: 'Trim first 2s — keep ladle hand in frame.',
      preview_info: {
        angle: '45° down chest mount',
        framing: 'Pot + hands + prep bench',
        hands_visible: 'Yes',
        face_visible: 'No',
        tools: 'Wooden spoon, pot lid',
      },
      updated_at: now,
    },
  },
};

mkdirSync(dirname(storePath), { recursive: true });
writeFileSync(storePath, JSON.stringify(data, null, 2));
console.log(`Seeded pipeline for ${code} → ${storePath}`);
console.log(`Open UPRM with: /dataset-store/uprm?role=contributor&user=${encodeURIComponent(code)}`);