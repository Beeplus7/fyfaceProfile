import { pipelineHandoff } from './api';

/** Advance pipeline when an OS stage completes (production path with ?pipeline=). */
export async function pipelineHandoffFromUrl(params: URLSearchParams, to: string): Promise<void> {
  const id = params.get('pipeline');
  if (!id) return;
  await pipelineHandoff(id, to);
}