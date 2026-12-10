/** OS 05 — Capture + Video Studio. Brief / pipeline types come from OS 04. */

import type { Codec, EnvironmentKind, Fps, Mount, Resolution, Skill, TechSpec } from '../os04/schema';

export const OS05_UPLOAD_STATUSES = ['NotStarted', 'Uploading', 'Paused', 'Complete', 'Failed'] as const;
export type Os05UploadStatus = (typeof OS05_UPLOAD_STATUSES)[number];

export const OS05_STATUSES = ['Capturing', 'Reviewing', 'Uploading', 'Uploaded', 'Rejected', 'Reshoot'] as const;
export type Os05Status = (typeof OS05_STATUSES)[number];

export const OS05_GATES = ['Pass', 'Fail', 'Pending'] as const;
export type Os05Gate = (typeof OS05_GATES)[number];

export const OS05_LIGHTING = ['Good', 'Low'] as const;
export type Os05Lighting = (typeof OS05_LIGHTING)[number];

export type BriefSnapshot = {
  taskName: string;
  skill: Skill;
  techSpec: TechSpec;
  startStage: string;
  endStage: string;
  steps: string[];
  mustShow: string[];
  mustNotShow: string[];
  environment: EnvironmentKind;
  payPerVideo: number;
  deadline: string;
  licence: string;
};

export type StudioStep = {
  stepNo: number;
  title: string;
  startSec: number;
  endSec: number;
  note: string;
};

export type StudioChecks = {
  privacy: Os05Gate;
  safety: Os05Gate;
  framing: Os05Gate;
  handsVisible: boolean;
  lighting: Os05Lighting;
  angleOk: boolean;
  durationOk: boolean;
};

export type StudioMetadata = {
  taskId: string;
  contributorCode: string;
  equipment: { mount: Mount; resolution: Resolution; fps: Fps; codec: Codec };
  environment: EnvironmentKind;
  timestamps: { recordedAt: string; uploadedAt: string };
  durationSec: number;
  codec: Codec;
  fileSizeBytes: number;
  checksum: string;
};

export type DetectedSpec = {
  resolution: Resolution;
  fps: number;
  codec: string;
  mount: string;
  angle: string;
  durationSec: number;
};

export type FileInfo = {
  fileUrl: string;
  checksum: string;
  fileSizeBytes: number;
  durationSec?: number;
  codec?: string;
};

export type Actor = {
  role: 'buyer' | 'contributor' | 'admin';
  id: string;
};

export type StudioSession = {
  id: string;
  taskId: string;
  pipelineVideoId: string;
  contributorId: string;
  contributorCode: string;
  briefSnapshot: BriefSnapshot;
  originalFileUrl: string;
  editedFileUrl: string;
  originalChecksum: string;
  editedChecksum: string;
  version: number;
  steps: StudioStep[];
  checks: StudioChecks;
  metadataJson: StudioMetadata;
  uploadProgress: number;
  uploadStatus: Os05UploadStatus;
  status: Os05Status;
  reshootTodo: string;
  createdAt: string;
  updatedAt: string;
};

export const DEFAULT_DURATION_MIN = 60;
export const DEFAULT_DURATION_MAX = 300;

export function emptyChecks(): StudioChecks {
  return {
    privacy: 'Pending',
    safety: 'Pending',
    framing: 'Pending',
    handsVisible: false,
    lighting: 'Good',
    angleOk: false,
    durationOk: false,
  };
}

export function emptyMetadata(partial: Partial<StudioMetadata> & { taskId: string; contributorCode: string }): StudioMetadata {
  return {
    equipment: { mount: 'Chest', resolution: '1080p', fps: 60, codec: 'H.264' },
    environment: 'Domestic',
    timestamps: { recordedAt: '', uploadedAt: '' },
    durationSec: 0,
    codec: 'H.264',
    fileSizeBytes: 0,
    checksum: '',
    ...partial,
  };
}
