import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { projectRefFor, readProjectRef, type PipelineVideo } from '../os04/schema.ts';
import { canAccessOs, findBriefByRef, pipelineOsHref, taskAcceptedInDashboard } from './systemPipeline.ts';
import type { TaskBrief } from '../os04/schema.ts';

test('project ref is stable across task + video ids', () => {
  assert.equal(projectRefFor('TB-001', 'VID-1234'), 'PRJ-TB-001-VID-1234');
  const v = {
    taskId: 'TB-002',
    videoId: 'VID-99',
    metadataJson: {},
  } as PipelineVideo;
  assert.equal(readProjectRef(v), 'PRJ-TB-002-VID-99');
  v.metadataJson = { projectRef: 'PRJ-CUSTOM' };
  assert.equal(readProjectRef(v), 'PRJ-CUSTOM');
});

test('findBriefByRef matches raw id and display id', () => {
  const briefs: TaskBrief[] = [
    {
      id: 'TB-100',
      taskName: 'Chef — Jollof',
    } as TaskBrief,
  ];
  assert.ok(findBriefByRef(briefs, 'TB-100'));
  assert.ok(findBriefByRef(briefs, 'Jollof-100'));
});

test('OS gates enforce pipeline stage order', () => {
  const accepted = { status: 'Accepted' } as PipelineVideo;
  assert.equal(canAccessOs(5, accepted).ok, true);
  assert.equal(canAccessOs(6, accepted).ok, false);

  const uploaded = { status: 'Uploaded' } as PipelineVideo;
  assert.equal(canAccessOs(6, uploaded).ok, true);
  assert.equal(canAccessOs(7, uploaded).ok, false);

  const packaged = { status: 'Packaged' } as PipelineVideo;
  assert.equal(canAccessOs(7, packaged).ok, true);
  assert.equal(canAccessOs(9, packaged).ok, false);
});

test('pipelineOsHref carries task video project', () => {
  const href = pipelineOsHref(5, {
    mfCode: 'MF-0001',
    taskId: 'TB-1',
    videoId: 'VID-1',
    projectRef: 'PRJ-TB-1-VID-1',
  });
  assert.match(href, /task=TB-1/);
  assert.match(href, /video=VID-1/);
  assert.match(href, /project=PRJ/);
});

test('taskAcceptedInDashboard respects Matched vs Accepted', () => {
  const tasks = [{ id: 'TB-1', displayId: 'TASK-1', status: 'Matched' }];
  assert.equal(taskAcceptedInDashboard(tasks, 'TASK-1'), false);
  tasks[0].status = 'Accepted';
  assert.equal(taskAcceptedInDashboard(tasks, 'TB-1'), true);
});