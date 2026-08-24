const defaultFps = 60;

export function framesToMs(frames: number, fps = defaultFps): number {
  return (frames * 1000) / fps;
}

export function msToFrames(ms: number, fps = defaultFps): number {
  return Math.round((ms / 1000) * fps);
}

export function toleranceToMs(requirement: { toleranceFrames?: number; toleranceMs?: number }, fps = defaultFps): number {
  if (requirement.toleranceMs !== undefined) return requirement.toleranceMs;
  if (requirement.toleranceFrames !== undefined) return framesToMs(requirement.toleranceFrames, fps);
  return 0;
}
