#!/usr/bin/env node
/* Validate locale packs: every language matches SK keys and shape. */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LangId, LangSpec, LocalePack } from '../src/types';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const chapterKeys = ['gateK', 'pathK', 'lesK', 'annK', 'gldK', 'altK', 'subK', 'walkK'];

function load(name: string): LocalePack {
  return JSON.parse(readFileSync(join(root, 'locales', name), 'utf8')) as LocalePack;
}

const langs = JSON.parse(readFileSync(join(root, 'locales', 'langs.json'), 'utf8')) as LangSpec[];
const ids = langs.map((l) => l.id as LangId);
if (!ids.length || ids[0] !== 'sk') {
  throw new Error('locales/langs.json must start with sk');
}
const packs = Object.fromEntries(ids.map((id: LangId) => [id, load(`${id}.json`)])) as Record<
  LangId,
  LocalePack
>;
const sk = packs.sk;
const skCat = sk.cat ?? {};
const skVoice = sk.voice ?? {};
const skMeta = sk.meta ?? {};

for (const [lid, pack] of Object.entries(packs)) {
  const packCat = pack.cat ?? {};
  const packVoice = pack.voice ?? {};
  const packMeta = pack.meta ?? {};
  const missingUi = Object.keys(sk.ui).filter((k) => !(k in pack.ui));
  const extraUi = Object.keys(pack.ui).filter((k) => !(k in sk.ui));
  const missingCat = Object.keys(skCat).filter((k) => !(k in packCat));
  if (missingUi.length) throw new Error(`${lid} ui missing: ${missingUi.join(', ')}`);
  if (extraUi.length) throw new Error(`${lid} ui extra: ${extraUi.join(', ')}`);
  if (missingCat.length) throw new Error(`${lid} cat missing: ${missingCat.join(', ')}`);
  if (Object.keys(packVoice).sort().join() !== Object.keys(skVoice).sort().join()) {
    throw new Error(`${lid} voice keys differ from SK`);
  }
  if (Object.keys(packMeta).sort().join() !== Object.keys(skMeta).sort().join()) {
    throw new Error(`${lid} meta keys differ from SK`);
  }
  if ((packMeta.places || []).length !== (skMeta.places || []).length) {
    throw new Error(`${lid} meta.places length differs from SK`);
  }
  if ((pack.hints || []).length !== 5) throw new Error(`${lid} needs 5 hints`);
  if ((pack.tour || []).length !== 5) throw new Error(`${lid} needs 5 tour beats`);
  const iterKeys = Object.keys(pack.iters || {})
    .sort()
    .join();
  if (iterKeys !== '2h,full,half') throw new Error(`${lid} iters must be 2h / half / full`);
  for (const key of chapterKeys) {
    if (/^.+ — /.test(pack.ui[key] || '')) {
      throw new Error(`${lid} ${key} still has a chapter prefix`);
    }
  }
}

console.log(`i18n ok — ${ids.join(', ')}`);
