import js from '@eslint/js';
import tsParser from '@typescript-eslint/parser';
import importPlugin from 'eslint-plugin-import-x';
import jestDom from 'eslint-plugin-jest-dom';
import jsxA11Y from 'eslint-plugin-jsx-a11y-x';
import pluginReactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import testingLibrary from 'eslint-plugin-testing-library';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import pluginQuery from '@tanstack/eslint-plugin-query';

export default [
  js.configs.recommended,
  importPlugin.flatConfigs.recommended,
  jsxA11Y.configs.recommended,
  jestDom.configs['flat/recommended'],
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  ...pluginQuery.configs['flat/recommended'],
  {
    files: ['**/__tests__/**/*.[jt]s?(x)', '**/*.{test,spec}.[jt]s?(x)'],
    plugins: {
      'testing-library': testingLibrary
    },
    ...testingLibrary.configs['flat/react'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off'
    }
  },
  {
    files: ['**/*.js', '**/*.ts', '**/*.tsx'],
    plugins: {
      'react-refresh': reactRefresh,
      'react-hooks': pluginReactHooks,
      'testing-library': testingLibrary
    },

    languageOptions: {
      globals: {
        ...globals.browser
      },

      parser: tsParser,
      parserOptions: {
        projectService: true
      },
      ecmaVersion: 'latest',
      sourceType: 'module'
    },

    settings: {
      'import-x/resolver': {
        typescript: true,
        node: true
      }
    },

    rules: {
      eqeqeq: 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/no-unnecessary-condition': 'error',
      '@typescript-eslint/no-misused-promises': [
        'error',
        {
          checksVoidReturn: false
        }
      ],
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true }
      ],
      '@typescript-eslint/no-deprecated': 'error',
      'react-refresh/only-export-components': 'warn',
      'import-x/no-default-export': 'error',
      'import-x/no-unresolved': ['error', { caseSensitive: true }],
      // https://typescript-eslint.io/rules/no-empty-function/#how-to-use
      'no-empty-function': 'off',

      'import-x/order': [
        'error',
        {
          groups: [
            'builtin',
            'external',
            'internal',
            ['sibling', 'parent'],
            'index',
            'object',
            'type',
            'unknown'
          ],

          'newlines-between': 'always',

          alphabetize: {
            order: 'asc',
            caseInsensitive: true
          }
        }
      ],

      'testing-library/consistent-data-testid': [
        'error',
        {
          testIdPattern: '^([a-z0-9]+-?:?)+$'
        }
      ],

      ...pluginReactHooks.configs.recommended.rules
    }
  }
];
