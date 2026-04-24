import pathe from "pathe";
import { defu } from "defu";
import { findUp } from "find-up";
import { createJiti } from "jiti";

export interface MinotaurConfig {
  entry: string;
}

// 1. Search for and load minotaur.config.ts
// 2. Search for and load package.json#minotaur
// 3. Load authz.ts
// 4. Load authz/index.ts
export async function loadConfig() {
  const defaultConfig: MinotaurConfig = {
    entry: "./authz",
  };

  const minotaurConfig = await findUp([
    "minotaur.config.js",
    "minotaur.config.ts",
  ]);
  if (minotaurConfig) {
    const jiti = createJiti(minotaurConfig);
    return validateConfig(
      defu(
        await jiti.import<MinotaurConfig>(minotaurConfig, { default: true }),
        defaultConfig,
      ),
    );
  }

  const packageJson = await findUp("package.json");
  if (packageJson) {
    const config = await import(packageJson);
    return validateConfig(defu(config.minotaur, defaultConfig));
  }

  return validateConfig(defaultConfig);
}

function validateConfig(config: MinotaurConfig) {
  config.entry = pathe.resolve(config.entry);
  return config;
}
