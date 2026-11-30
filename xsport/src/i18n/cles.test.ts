/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import fr from './fr';

// Chaque texte appelé dans le code avec une clé fixe — t('groupe.cle') — doit exister en français
const PLURIEL = /_(zero|one|two|few|many|other)$/;
const connues = new Set(Object.entries(fr as unknown as Record<string, Record<string, string>>)
  .flatMap(([g, v]) => Object.keys(v).flatMap(k => [`${g}.${k}`, `${g}.${k.replace(PLURIEL, '')}`])));

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap(n => {
    const p = join(dossier, n);
    if (statSync(p).isDirectory()) return fichiers(p);
    return /\.(tsx?|ts)$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
  });
}

describe('clés de traduction utilisées dans le code', () => {
  it('existent toutes en français', () => {
    const racine = fileURLToPath(new URL('..', import.meta.url));
    const manquantes: string[] = [];
    for (const f of fichiers(racine)) {
      const src = readFileSync(f, 'utf8');
      for (const m of src.matchAll(/\bt\(\s*'([a-z_]+\.[a-zA-Z0-9_]+)'/g)) {
        if (!connues.has(m[1])) manquantes.push(`${m[1]}  (${f.slice(racine.length)})`);
      }
    }
    expect([...new Set(manquantes)].sort()).toEqual([]);
  });
});
