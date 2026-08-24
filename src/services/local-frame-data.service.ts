import type { CachedCharacterFrameData, CachedFrameDataMove } from '@/domain/frame-data/types';

const frameDataModules = import.meta.glob('../data/frame-data/t8/*.json', {
  import: 'default',
}) as Record<string, () => Promise<CachedCharacterFrameData>>;

function modulePathForCharacter(characterId: string) {
  return `../data/frame-data/t8/${characterId}.json`;
}

export async function getCachedCharacterFrameData(characterId: string): Promise<CachedCharacterFrameData | null> {
  const loader = frameDataModules[modulePathForCharacter(characterId)];
  return loader ? loader() : null;
}

export async function getCachedMoves(characterId: string): Promise<CachedFrameDataMove[]> {
  return (await getCachedCharacterFrameData(characterId))?.moves ?? [];
}

export async function findCachedMove(characterId: string, command: string): Promise<CachedFrameDataMove | null> {
  const moves = await getCachedMoves(characterId);
  return moves.find((move) => move.command === command) ?? null;
}
