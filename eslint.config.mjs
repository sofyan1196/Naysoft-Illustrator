import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'src/**/*', 'electron/**/*', 'release/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
