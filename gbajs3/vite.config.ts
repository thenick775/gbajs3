import react from '@vitejs/plugin-react-swc';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig } from 'vite';
import { createHtmlPlugin } from 'vite-plugin-html';
import { VitePWA } from 'vite-plugin-pwa';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { coverageConfigDefaults } from 'vitest/config';

// eslint-disable-next-line import/no-default-export
export default defineConfig(({ mode }) => {
  const withCOIServiceWorker = mode === 'with-coi-serviceworker';
  const cloudSyncAuthPath = 'cloud-sync-auth.html';

  return {
    base: './',
    // Work around react-draggable shipping process.env.DRAGGABLE_DEBUG in the browser bundle.
    // Upstream issue: https://github.com/react-grid-layout/react-draggable/issues/806
    define: {
      'process.env': {}
    },
    plugins: [
      react({
        plugins: [
          [
            '@swc/plugin-emotion',
            {
              // items for component selectors with MUI+SWC
              autoLabel: 'dev-only',
              labelFormat: '[local]',
              importMap: {
                '@mui/material/styles': {
                  styled: {
                    canonicalImport: ['@emotion/styled', 'default'],
                    styledBaseImport: ['@mui/material/styles', 'styled']
                  }
                }
              }
            }
          ]
        ],
        useAtYourOwnRisk_mutateSwcOptions: (options) => {
          options.jsc ??= {};
          options.jsc.transform ??= {};
          options.jsc.transform.reactCompiler = {
            panicThreshold: 'all_errors'
          };
        }
      }),
      withCOIServiceWorker
        ? [
            createHtmlPlugin({
              pages: [
                {
                  filename: 'index.html',
                  template: 'index.html',
                  injectOptions: {
                    tags: [
                      {
                        tag: 'script',
                        attrs: { src: 'coi-sw.js' },
                        injectTo: 'head-prepend'
                      }
                    ]
                  }
                },
                {
                  filename: cloudSyncAuthPath,
                  template: cloudSyncAuthPath,
                  injectOptions: {
                    tags: [
                      {
                        tag: 'script',
                        attrs: { src: 'coi-sw.js' },
                        injectTo: 'head-prepend'
                      }
                    ]
                  }
                }
              ]
            })
          ]
        : [],
      VitePWA({
        registerType: 'prompt',
        injectRegister: null,
        includeAssets: ['./img/favicon.ico'],
        manifest: {
          name: 'Gbajs3',
          short_name: 'GJ3',
          description: 'GBA emulator online in the Browser',
          theme_color: '#121821',
          background_color: '#121821',
          icons: [
            {
              src: './img/icon-192x192.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: './img/icon-256x256.png',
              sizes: '256x256',
              type: 'image/png'
            },
            {
              src: './img/icon-384x384.png',
              sizes: '384x384',
              type: 'image/png'
            },
            {
              src: './img/icon-512x512.png',
              sizes: '512x512',
              type: 'image/png'
            },
            {
              src: './img/maskable-icon-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable'
            },
            {
              src: './img/maskable-icon-256x256.png',
              sizes: '256x256',
              type: 'image/png',
              purpose: 'maskable'
            },
            {
              src: './img/maskable-icon-384x384.png',
              sizes: '384x384',
              type: 'image/png',
              purpose: 'maskable'
            },
            {
              src: './img/maskable-icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ],
          screenshots: [
            {
              src: 'img/desktop.png',
              sizes: '2054x1324',
              type: 'image/png',
              form_factor: 'wide',
              label: 'Desktop Gbajs3'
            },
            {
              src: 'img/mobile.png',
              sizes: '1170x2532',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'Mobile Gbajs3'
            }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,wasm,data}'],
          ignoreURLParametersMatching: [/^state$/],
          navigateFallbackDenylist: [
            /^\/admin/,
            /\/cloud-sync-auth\.html(?:\?|$)/
          ]
        },
        ...(withCOIServiceWorker
          ? {
              injectRegister: null,
              strategies: 'injectManifest',
              srcDir: 'src/service-worker',
              filename: 'coi-sw.ts',
              injectManifest: {
                injectionPoint: undefined
              }
            }
          : {})
      }),
      viteStaticCopy({
        targets: [
          {
            src: 'node_modules/@thenick775/mgba-wasm/dist/*.wasm.map',
            dest: 'assets',
            rename: { stripBase: true }
          }
        ]
      }),
      {
        name: 'gbajs3-cross-origin-isolation-headers',
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            const path = req.url?.split('?')[0];
            const isCloudSyncAuth = path?.endsWith(`/${cloudSyncAuthPath}`);

            res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
            res.setHeader(
              'Cross-Origin-Opener-Policy',
              isCloudSyncAuth ? 'same-origin-allow-popups' : 'same-origin'
            );

            if (isCloudSyncAuth)
              res.setHeader('Referrer-Policy', 'no-referrer');

            next();
          });
        },
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const path = req.url?.split('?')[0];
            const isCloudSyncAuth = path?.endsWith(`/${cloudSyncAuthPath}`);

            res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
            res.setHeader(
              'Cross-Origin-Opener-Policy',
              isCloudSyncAuth ? 'same-origin-allow-popups' : 'same-origin'
            );

            if (isCloudSyncAuth)
              res.setHeader('Referrer-Policy', 'no-referrer');

            next();
          });
        }
      },
      visualizer({ gzipSize: true })
    ],
    build: {
      sourcemap: true,
      rolldownOptions: {
        input: {
          main: 'index.html',
          cloudSyncAuth: cloudSyncAuthPath
        },
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /node_modules[\\/](react|react-dom|scheduler)([\\/]|$)/
              },
              {
                name: 'emotion',
                test: /node_modules[\\/]@emotion[\\/](react|styled)([\\/]|$)/
              },
              {
                name: 'mui',
                test: /node_modules[\\/]@mui[\\/]material([\\/]|$)/
              },
              {
                name: 'mui-x',
                test: /node_modules[\\/]@mui[\\/]x-tree-view([\\/]|$)/
              },
              {
                name: 'mgba',
                test: /node_modules[\\/]@thenick775[\\/]mgba-wasm([\\/]|$)/
              },
              {
                name: 'onboarding',
                test: /node_modules[\\/]react-ios-pwa-prompt-ts([\\/]|$)/
              },
              {
                name: 'dnd',
                test: /node_modules[\\/](react-draggable|react-dropzone|react-rnd)([\\/]|$)/
              },
              {
                name: 'query',
                test: /node_modules[\\/](?:@tanstack|zod)([\\/]|$)/
              },
              {
                name: 'ui',
                test: /node_modules[\\/](react-modal|react-hot-toast|react-spinners|react-animate-height|react-icons|react-error-boundary)([\\/]|$)/
              },
              {
                name: 'hooks',
                test: /node_modules[\\/](react-hook-form|@uidotdev[\\/]usehooks|jwt-decode|nanoid)([\\/]|$)/
              },
              {
                name: 'zip',
                test: /node_modules[\\/]@zip\.js[\\/]zip\.js([\\/]|$)/
              }
            ]
          }
        }
      }
    },
    test: {
      globals: true,
      restoreMocks: true,
      environment: 'jsdom',
      setupFiles: ['./test/setup.ts'],
      coverage: {
        provider: 'v8',
        include: ['src', 'scripts'],
        reporter: ['html', 'json-summary', 'json'],
        exclude: [
          ...coverageConfigDefaults.exclude,
          'test/**',
          'src/emulator/mgba/wasm/**',
          '**/*.d.ts',
          '**/*eslint*',
          '**/service-worker/**',
          '**/.DS_Store'
        ]
      }
    }
  };
});
