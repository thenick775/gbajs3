import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { generateHomebrewCatalog } from './generate-homebrew-gba-catalog';

const tempDirectories: string[] = [];

const fakeGit = `#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

const args = process.argv.slice(2);
if (args[0] === 'clone') {
  const cloneUrl = args.at(-2);
  const repositoryDir = args.at(-1);
  const source = cloneUrl.includes('gbdev')
    ? 'gb'
    : cloneUrl.includes('retrobrews/gba-games')
      ? 'retrobrews-gba'
      : cloneUrl.includes('retrobrews/gbc-games')
        ? 'retrobrews-gbc'
        : 'gba';
  const entryDir = join(repositoryDir, 'entries', 'example');
  const unsupportedEntryDir = join(repositoryDir, 'entries', 'unsupported');
  if (source.startsWith('retrobrews')) {
    const game = source === 'retrobrews-gba'
      ? '<game><path>./example.gba</path><name>Retro Example</name><desc>Example description</desc><image>./example.png</image><developer>Retro Dev</developer></game>'
      : '<game><path>./example.gbc</path><name>Retro Color</name></game>';
    await mkdir(repositoryDir, { recursive: true });
    await writeFile(
      join(repositoryDir, 'gamelist.xml'),
      '<?xml version="1.0"?><gameList>' + game + '</gameList>'
    );
    process.exit();
  }
  const manifest = source === 'gb'
    ? {
        platform: 'GB',
        slug: 'example-gb',
        title: 'Example GB',
        developer: [{ name: 'GB Dev' }, 'Contributor'],
        files: [
          { filename: 'roms/Example GB.gb', playable: true },
          { filename: 'readme.txt', playable: false }
        ]
      }
    : {
        platform: 'GBA',
        title: 'Example GBA',
        gameLicense: 'MIT',
        website: ['https://example.test'],
        screenshots: ['images/screenshot.png'],
        files: [{ filename: 'Example GBA.gba', playable: true }]
      };
  await mkdir(entryDir, { recursive: true });
  await writeFile(join(entryDir, 'game.json'), JSON.stringify(manifest));
  await mkdir(unsupportedEntryDir, { recursive: true });
  await writeFile(
    join(unsupportedEntryDir, 'game.json'),
    JSON.stringify({
      platform: 'NDS',
      files: [{ filename: 'Unsupported.gba', playable: true }]
    })
  );
} else if (args.includes('ls-tree')) {
  const source = basename(args[1]);
  process.stdout.write(
    source === 'gbdev-gb'
      ? 'entries/example/game.json\\nentries/example/cover.png\\n'
      : 'entries/example/game.json\\nentries/unsupported/game.json\\n'
  );
}
`;

afterEach(async () => {
  await Promise.all(
    tempDirectories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true }))
  );
});

describe('generate-homebrew-gba-catalog', () => {
  it('aggregates source manifests and Retrobrews games into a playable catalog', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'homebrew-generator-test-'));
    tempDirectories.push(tempDir);
    const gitPath = join(tempDir, 'git');
    await writeFile(gitPath, fakeGit, { mode: 0o755 });
    vi.stubEnv('PATH', `${tempDir}:${process.env.PATH}`);

    const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {
      /* empty */
    });

    await generateHomebrewCatalog(join(tempDir, 'public/homebrew/gba.json'));

    expect(consoleLogSpy).toHaveBeenNthCalledWith(1, 'Processing gbdev-gb');
    expect(consoleLogSpy).toHaveBeenNthCalledWith(
      2,
      'Added 1 entries from gbdev-gb'
    );
    expect(consoleLogSpy).toHaveBeenNthCalledWith(3, 'Processing gbadev-gba');
    expect(consoleLogSpy).toHaveBeenNthCalledWith(
      4,
      'Added 1 entries from gbadev-gba'
    );
    expect(consoleLogSpy).toHaveBeenNthCalledWith(
      5,
      'Processing retrobrews-gba'
    );
    expect(consoleLogSpy).toHaveBeenNthCalledWith(
      6,
      'Added 1 entries from retrobrews-gba'
    );
    expect(consoleLogSpy).toHaveBeenNthCalledWith(
      7,
      'Processing retrobrews-gbc'
    );
    expect(consoleLogSpy).toHaveBeenNthCalledWith(
      8,
      'Added 1 entries from retrobrews-gbc'
    );
    expect(consoleLogSpy).toHaveBeenNthCalledWith(
      9,
      'Generated 4 homebrew entries'
    );

    const catalog = JSON.parse(
      await readFile(join(tempDir, 'public/homebrew/gba.json'), 'utf8')
    ) as { entries: Record<string, unknown>[] };

    expect(catalog.entries).toEqual([
      {
        slug: 'gbdev-gb-example-gb',
        title: 'Example GB',
        platform: 'GB',
        developer: 'GB Dev, Contributor',
        source: {
          name: 'GBDev',
          url: 'https://github.com/gbdev/database'
        },
        cover: {
          url: 'https://raw.githubusercontent.com/gbdev/database/master/entries/example/cover.png'
        },
        rom: {
          url: 'https://raw.githubusercontent.com/gbdev/database/master/entries/example/roms/Example%20GB.gb'
        }
      },
      {
        slug: 'gbadev-gba-example',
        title: 'Example GBA',
        platform: 'GBA',
        license: 'MIT',
        website: 'https://example.test',
        source: {
          name: 'GBADev',
          url: 'https://github.com/gbadev-org/games'
        },
        cover: {
          url: 'https://raw.githubusercontent.com/gbadev-org/games/master/entries/example/images/screenshot.png'
        },
        rom: {
          url: 'https://raw.githubusercontent.com/gbadev-org/games/master/entries/example/Example%20GBA.gba'
        }
      },
      {
        slug: 'retrobrews-gbc-example',
        title: 'Retro Color',
        platform: 'GBC',
        source: {
          name: 'Retrobrews',
          url: 'https://github.com/retrobrews/gbc-games'
        },
        rom: {
          url: 'https://raw.githubusercontent.com/retrobrews/gbc-games/master/example.gbc'
        }
      },
      {
        slug: 'retrobrews-gba-example',
        title: 'Retro Example',
        platform: 'GBA',
        developer: 'Retro Dev',
        description: 'Example description',
        source: {
          name: 'Retrobrews',
          url: 'https://github.com/retrobrews/gba-games'
        },
        cover: {
          url: 'https://raw.githubusercontent.com/retrobrews/gba-games/master/example.png'
        },
        rom: {
          url: 'https://raw.githubusercontent.com/retrobrews/gba-games/master/example.gba'
        }
      }
    ]);
  });
});
