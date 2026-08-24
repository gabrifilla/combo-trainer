import type { InputSequence } from '@/domain/training/types';

export interface FrameDataProviderCredit {
  name: string;
  url: string;
}

export interface CachedFrameDataMove {
  id: string;
  moveNumber: number;
  command: string;
  name?: string;
  input: InputSequence;
  hitLevel: string;
  damage: string;
  startup: string;
  block: string;
  hit: string;
  counterHit: string;
  notes: string;
  tags?: Record<string, string>;
  transitions?: string[];
  recovery?: string;
  wavuId?: string;
  video?: string;
  image?: string;
  source: string;
}

export interface CachedCharacterFrameData {
  game: 't8';
  characterId: string;
  source: string;
  syncedAt: string;
  credits: FrameDataProviderCredit[];
  moves: CachedFrameDataMove[];
}

export interface FrameDataManifestEntry {
  characterId: string;
  path: string;
  moveCount: number;
  source: string;
  syncedAt: string;
}

export interface FrameDataManifest {
  game: 't8';
  syncedAt: string;
  credits: FrameDataProviderCredit[];
  characters: FrameDataManifestEntry[];
}
