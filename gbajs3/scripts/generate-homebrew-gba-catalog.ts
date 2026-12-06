import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join } from 'node:path';
import { promisify } from 'node:util';

import { XMLParser } from 'fast-xml-parser';
import { z } from 'zod';

type CatalogEntry = {
  slug: string;
  title: string;
  platform: string;
  developer?: string;
  description?: string;
  tags?: string[];
  license?: string;
  website?: string;
  cover?: { url: string };
  source?: { name: string; url: string };
  rom: { url: string };
};

type CatalogSource = {
  id: string;
  cloneUrl: string;
  rawUrl: string;
  format: 'manifest' | 'gamelist';
  source: { name: string; url: string };
};

const GbaDevManifestSchema = z.object({
  platform: z.string().optional(),
  slug: z.string().optional(),
  title: z.string().optional(),
  developer: z
    .union([
      z.string(),
      z.object({ name: z.string() }),
      z.array(z.union([z.string(), z.object({ name: z.string() })]))
    ])
    .optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
  license: z.string().optional(),
  gameLicense: z.string().optional(),
  website: z
    .union([z.string(), z.object({ url: z.string() }), z.array(z.string())])
    .optional(),
  gameWebsite: z.string().optional(),
  screenshots: z.array(z.string()).optional(),
  files: z
    .array(z.object({ filename: z.string(), playable: z.boolean().optional() }))
    .optional()
});

const RetrobrewsGameListSchema = z.object({
  gameList: z.object({
    game: z.array(
      z.object({
        path: z.string(),
        name: z.string(),
        desc: z.string().optional(),
        image: z.string().optional(),
        developer: z.string().optional()
      })
    )
  })
});

const run = promisify(execFile);

const supportedPlatforms = ['GB', 'GBC', 'GBA'];
const supportedRomExtensions = ['.gba', '.gbc', '.gb', '.zip', '.7z'];
const platformByRomExtension = new Map([
  ['.gba', 'GBA'],
  ['.gbc', 'GBC'],
  ['.gb', 'GB']
]);

const sources: CatalogSource[] = [
  {
    id: 'gbdev-gb',
    cloneUrl: 'https://github.com/gbdev/database.git',
    rawUrl: 'https://raw.githubusercontent.com/gbdev/database/master',
    format: 'manifest',
    source: { name: 'GBDev', url: 'https://github.com/gbdev/database' }
  },
  {
    id: 'gbadev-gba',
    cloneUrl: 'https://github.com/gbadev-org/games.git',
    rawUrl: 'https://raw.githubusercontent.com/gbadev-org/games/master',
    format: 'manifest',
    source: { name: 'GBADev', url: 'https://github.com/gbadev-org/games' }
  },
  {
    id: 'retrobrews-gba',
    cloneUrl: 'https://github.com/retrobrews/gba-games.git',
    rawUrl: 'https://raw.githubusercontent.com/retrobrews/gba-games/master',
    format: 'gamelist',
    source: {
      name: 'Retrobrews',
      url: 'https://github.com/retrobrews/gba-games'
    }
  },
  {
    id: 'retrobrews-gbc',
    cloneUrl: 'https://github.com/retrobrews/gbc-games.git',
    rawUrl: 'https://raw.githubusercontent.com/retrobrews/gbc-games/master',
    format: 'gamelist',
    source: {
      name: 'Retrobrews',
      url: 'https://github.com/retrobrews/gbc-games'
    }
  }
];

const encodePath = (path: string) =>
  path.split('/').map(encodeURIComponent).join('/');

const developerName = (
  developer: z.infer<typeof GbaDevManifestSchema>['developer']
) => {
  if (Array.isArray(developer))
    return developer
      .map((value) => (typeof value === 'string' ? value : value.name))
      .join(', ');

  return typeof developer === 'string' ? developer : developer?.name;
};

const websiteUrl = (
  website: z.infer<typeof GbaDevManifestSchema>['website']
) => {
  if (Array.isArray(website)) return website[0];

  return typeof website === 'string' ? website : website?.url;
};

const parseGbaDevManifest = (
  source: CatalogSource,
  manifestPath: string,
  manifestContents: string,
  files: string[]
) => {
  const entryPath = dirname(manifestPath);
  const entryName = entryPath.split('/')[1];
  const manifest = GbaDevManifestSchema.parse(JSON.parse(manifestContents));
  const rom = manifest.files?.find(
    (file) =>
      file.playable &&
      supportedRomExtensions.some((extension) =>
        file.filename.toLowerCase().endsWith(extension)
      )
  );
  if (!supportedPlatforms.includes(manifest.platform ?? '') || !rom)
    return undefined;

  const cover =
    files
      .find(
        (file) =>
          file.startsWith(`${entryPath}/`) &&
          /^cover\.(gif|jpe?g|png|webp)$/i.test(
            file.slice(entryPath.length + 1)
          )
      )
      ?.slice(entryPath.length + 1) ?? manifest.screenshots?.[0];
  const entryUrl = `${source.rawUrl}/${encodePath(entryPath)}`;

  return {
    slug: `${source.id}-${manifest.slug ?? entryName}`,
    title: manifest.title ?? entryName,
    platform: manifest.platform ?? '',
    developer: developerName(manifest.developer),
    description: manifest.description,
    tags: manifest.tags,
    license: manifest.gameLicense ?? manifest.license,
    website: websiteUrl(manifest.website) ?? manifest.gameWebsite,
    source: source.source,
    cover: cover ? { url: `${entryUrl}/${encodePath(cover)}` } : undefined,
    rom: { url: `${entryUrl}/${encodePath(rom.filename)}` }
  } satisfies CatalogEntry;
};

const parseRetrobrewsGameList = (source: CatalogSource, gameList: string) => {
  const parser = new XMLParser({
    isArray: (tagName) => tagName === 'game',
    parseTagValue: false
  });
  const entries: CatalogEntry[] = [];

  const catalog = RetrobrewsGameListSchema.parse(parser.parse(gameList));

  for (const game of catalog.gameList.game) {
    const romPath = game.path.replace(/^\.\//, '');
    const extension = extname(romPath).toLowerCase();
    const platform = platformByRomExtension.get(extension);
    if (!platform) continue;

    const title = game.name.trim();
    const imagePath = game.image?.replace(/^\.\//, '');
    entries.push({
      slug: `${source.id}-${basename(romPath, extension)}`,
      title,
      platform,
      developer: game.developer,
      description: game.desc,
      source: source.source,
      cover: imagePath
        ? { url: `${source.rawUrl}/${encodePath(imagePath)}` }
        : undefined,
      rom: {
        url: `${source.rawUrl}/${encodePath(romPath)}`
      }
    });
  }

  return entries;
};

const readGbaDevEntries = async (
  source: CatalogSource,
  repositoryDir: string
) => {
  const { stdout } = await run('git', [
    '-C',
    repositoryDir,
    'ls-tree',
    '-r',
    '--name-only',
    'HEAD',
    'entries'
  ]);
  const files = stdout.trim().split('\n');
  const manifestPaths = files.filter((path) =>
    /^entries\/[^/]+\/game\.json$/.test(path)
  );
  const entries: CatalogEntry[] = [];

  for (const manifestPath of manifestPaths) {
    const entry = parseGbaDevManifest(
      source,
      manifestPath,
      await readFile(join(repositoryDir, manifestPath), 'utf8'),
      files
    );
    if (entry) entries.push(entry);
  }

  return entries;
};

const readRetrobrewsEntries = async (
  source: CatalogSource,
  repositoryDir: string
) =>
  parseRetrobrewsGameList(
    source,
    await readFile(join(repositoryDir, 'gamelist.xml'), 'utf8')
  );

export const generateHomebrewCatalog = async (
  outputFile = 'public/homebrew/gba.json'
) => {
  const sourceDir = await mkdtemp(join(tmpdir(), 'gbadev-games-'));

  try {
    const entries: CatalogEntry[] = [];

    for (const source of sources) {
      console.log(`Processing ${source.id}`);
      const entryCount = entries.length;

      const repositoryDir = join(sourceDir, source.id);
      await run('git', [
        'clone',
        '--depth',
        '1',
        '--filter=blob:none',
        '--sparse',
        source.cloneUrl,
        repositoryDir
      ]);
      await run('git', [
        '-C',
        repositoryDir,
        'sparse-checkout',
        'set',
        '--no-cone',
        source.format === 'manifest' ? 'entries/*/game.json' : 'gamelist.xml'
      ]);

      const sourceEntries =
        source.format === 'manifest'
          ? await readGbaDevEntries(source, repositoryDir)
          : await readRetrobrewsEntries(source, repositoryDir);
      entries.push(...sourceEntries);
      console.log(
        `Added ${entries.length - entryCount} entries from ${source.id}`
      );
    }

    entries.sort((a, b) => a.title.localeCompare(b.title));
    await mkdir(dirname(outputFile), { recursive: true });
    await writeFile(outputFile, JSON.stringify({ entries }) + '\n');
    console.log(`Generated ${entries.length} homebrew entries`);
  } finally {
    await rm(sourceDir, { force: true, recursive: true });
  }
};

if (import.meta.main) await generateHomebrewCatalog();
