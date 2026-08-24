import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCommand } from '../src/domain/input/command-parser';
import type {
  CachedCharacterFrameData,
  CachedFrameDataMove,
  FrameDataManifest,
  FrameDataProviderCredit,
} from '../src/domain/frame-data/types';
import { fetchTekkenDocsMoves } from '../src/services/tekkendocs-frame-data.service';
import type { TekkenDocsMove } from '../src/types/tekken-frame-data';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.join(rootDir, 'src/data/frame-data/t8');
const legacyComboDatabasePath = path.join(rootDir, 'src/data/characterCombos.json');
const defaultCharacters = ['steve', 'kazuya'];
const credits: FrameDataProviderCredit[] = [
  { name: 'TekkenDocs', url: 'https://tekkendocs.com/' },
  { name: 'RBNorway', url: 'https://rbnorway.org/' },
];

function slugifyCommand(command: string) {
  return command
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[+/,.~]/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function parseCharactersArg(args: string[]) {
  const explicit = args.find((arg) => arg.startsWith('--characters='));
  if (!explicit) return null;

  return explicit
    .replace('--characters=', '')
    .split(',')
    .map((character) => character.trim().toLowerCase())
    .filter(Boolean);
}

async function readAllKnownCharacters() {
  const raw = await fs.readFile(legacyComboDatabasePath, 'utf-8');
  return Object.keys(JSON.parse(raw) as Record<string, unknown>).sort();
}

async function resolveCharacters(args: string[]) {
  if (args.includes('--all')) return readAllKnownCharacters();
  return parseCharactersArg(args) ?? defaultCharacters;
}

function normalizeMove(characterId: string, move: TekkenDocsMove): CachedFrameDataMove {
  const id = `${characterId}-${slugifyCommand(move.command) || move.moveNumber}`;

  return {
    id,
    moveNumber: move.moveNumber,
    command: move.command,
    name: move.name,
    input: parseCommand(move.command),
    hitLevel: move.hitLevel,
    damage: move.damage,
    startup: move.startup,
    block: move.block,
    hit: move.hit,
    counterHit: move.counterHit,
    notes: move.notes,
    tags: move.tags,
    transitions: move.transitions,
    recovery: move.recovery,
    wavuId: move.wavuId,
    video: move.video,
    image: move.image,
    source: `https://tekkendocs.com/t8/${characterId}/${encodeURIComponent(move.command)}`,
  };
}

async function syncCharacter(characterId: string, syncedAt: string): Promise<CachedCharacterFrameData> {
  const moves = await fetchTekkenDocsMoves(characterId);

  if (moves.length === 0) {
    throw new Error(`No TekkenDocs moves found for ${characterId}`);
  }

  const data: CachedCharacterFrameData = {
    game: 't8',
    characterId,
    source: `https://tekkendocs.com/t8/${characterId}`,
    syncedAt,
    credits,
    moves: moves.map((move) => normalizeMove(characterId, move)),
  };

  await fs.writeFile(path.join(outputDir, `${characterId}.json`), `${JSON.stringify(data, null, 2)}\n`);
  return data;
}

const characters = await resolveCharacters(process.argv.slice(2));
const syncedAt = new Date().toISOString();
const manifest: FrameDataManifest = {
  game: 't8',
  syncedAt,
  credits,
  characters: [],
};

await fs.mkdir(outputDir, { recursive: true });

for (const characterId of characters) {
  console.log(`Syncing TekkenDocs frame data: ${characterId}`);
  const data = await syncCharacter(characterId, syncedAt);

  manifest.characters.push({
    characterId,
    path: `src/data/frame-data/t8/${characterId}.json`,
    moveCount: data.moves.length,
    source: data.source,
    syncedAt,
  });
}

await fs.writeFile(path.join(outputDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`Synced ${manifest.characters.length} characters.`);
for (const entry of manifest.characters) {
  console.log(`- ${entry.characterId}: ${entry.moveCount} moves`);
}
