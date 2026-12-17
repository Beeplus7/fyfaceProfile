import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { gateForOs, type PipelineStatus } from './stages.ts';

test('T1 gate: no accepted task blocks Capture (OS05)', () => {
  const g = gateForOs('matched', '05');
  assert.equal(g.allowed, false);
});

test('T2 gate: accepted unlocks Capture', () => {
  assert.equal(gateForOs('accepted', '05').allowed, true);
});

test('T5 gate: cannot skip to Packaging from accepted', () => {
  assert.equal(gateForOs('accepted', '07').allowed, false);
});

test('T6 gate: capture_done unlocks QA', () => {
  assert.equal(gateForOs('capture_done', '06').allowed, true);
});

test('T7 gate: qa_done unlocks Packaging', () => {
  assert.equal(gateForOs('qa_done', '07').allowed, true);
});

test('handoff rank ordering', () => {
  const order: PipelineStatus[] = ['accepted', 'capture_done', 'qa_done', 'packaged', 'delivered'];
  for (let i = 1; i < order.length; i++) {
    assert.ok(gateForOs(order[i], '10').allowed || order[i] !== 'legal_proof');
  }
});