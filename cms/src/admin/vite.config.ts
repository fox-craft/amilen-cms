import { mergeConfig, type UserConfig } from 'vite';

// Development only: let the Vite dev server answer on the local test domain.
export default (config: UserConfig) =>
  mergeConfig(config, {
    server: { allowedHosts: ['.amilen.test', 'localhost'] },
  });
