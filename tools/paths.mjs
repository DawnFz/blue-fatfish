import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoDir = fileURLToPath(new URL('../', import.meta.url));
export const releaseDir = join(repoDir, '..', 'release');
export const validationDir = join(repoDir, '..', 'scratch', 'validation');
export const standaloneName = '蓝色大肥鱼.html';
export const modelName = '蓝色大肥鱼.glb';
