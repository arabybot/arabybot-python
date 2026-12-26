import { fileURLToPath } from 'node:url';

/** Loads the addon as it was built into dist. */
const built = (file: string): string => fileURLToPath(new URL(`../dist/${file}`, import.meta.url));

export const previewAnnotations = (entry: string[] = []): string[] => [...entry, built('preview.js')];
export const managerEntries = (entry: string[] = []): string[] => [...entry, built('manager.js')];
