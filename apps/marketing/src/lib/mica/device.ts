export async function inspectDevice(): Promise<Record<string, string | boolean | number>> {
  const auto: Record<string, string | boolean | number> = {
    browser: navigator.userAgent.slice(0, 72),
    mediaRecorder: typeof MediaRecorder !== 'undefined',
  };
  if (typeof MediaRecorder !== 'undefined') {
    auto.webm = MediaRecorder.isTypeSupported('video/webm;codecs=vp9');
    auto.mp4 = MediaRecorder.isTypeSupported('video/mp4');
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    auto.camera = devices.some((d) => d.kind === 'videoinput');
    auto.mic = devices.some((d) => d.kind === 'audioinput');
  } catch {
    auto.camera = false;
    auto.mic = false;
  }
  const nav = navigator as Navigator & { connection?: { downlink?: number }; deviceMemory?: number };
  if (nav.connection?.downlink) auto.downlinkMbps = nav.connection.downlink;
  if (nav.deviceMemory) auto.deviceMemoryGb = nav.deviceMemory;
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      auto.storageMb = Math.round((est.quota || 0) / (1024 * 1024));
    }
  } catch {
    /* ignore */
  }
  auto.orientation = screen.orientation?.type || 'unknown';
  return auto;
}

export async function sampleCamera(): Promise<{ ok: boolean; note: string }> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: true,
    });
    const track = stream.getVideoTracks()[0];
    const cap = track.getSettings();
    stream.getTracks().forEach((t) => t.stop());
    return {
      ok: true,
      note: `${cap.width || '?'}×${cap.height || '?'} @ ${cap.frameRate || '?'}fps`,
    };
  } catch (err) {
    return { ok: false, note: err instanceof Error ? err.message : 'Permission blocked' };
  }
}
