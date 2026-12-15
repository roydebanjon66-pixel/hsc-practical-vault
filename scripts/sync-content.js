#!/usr/bin/env node
'use strict';

/**
 * Automatically scans `local-content/<subject>/<paper>/<practical>/`
 * (supporting both direct .jpg files AND `text/` + `figures/` subfolders)
 * and updates:
 *   1. `supabase/functions/_shared/manifest.ts`
 *   2. `docs/practicals-data.js`
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'local-content');
const MANIFEST_TS = path.join(ROOT, 'supabase', 'functions', '_shared', 'manifest.ts');
const PRACTICALS_JS = path.join(ROOT, 'docs', 'practicals-data.js');

const SUBJECT_ORDER = ['chemistry', 'physics', 'biology', 'higher-math', 'ict'];
const PAPER_ORDER = ['first-paper', 'second-paper', 'main-paper'];

function listSortedImages(dir, prefix = '') {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isFile() && /\.(jpg|jpeg|png)$/i.test(d.name))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((name) => (prefix ? `${prefix}/${name}` : name));
}

function prettifySlug(slug) {
  return slug
    .replace(/^exp-\d+-/i, '')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function loadExistingPracticalsData() {
  const window = {};
  const code = fs.readFileSync(PRACTICALS_JS, 'utf8');
  eval(code);
  return window.PRACTICALS_DATA || {};
}

function main() {
  const existingData = loadExistingPracticalsData();
  const manifestObj = {};
  let totalPracticals = 0;
  let totalImages = 0;

  for (const subjId of SUBJECT_ORDER) {
    const subjDir = path.join(CONTENT_DIR, subjId);
    if (!fs.existsSync(subjDir)) continue;

    manifestObj[subjId] = {};
    const subjMeta = existingData[subjId];
    const oldList = subjMeta?.practicals || [];
    const oldByKey = new Map(oldList.map((p) => [`${p.paper}:${p.id}`, p]));
    const nextPracticals = [];

    const paperDirs = fs
      .readdirSync(subjDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort((a, b) => {
        const ia = PAPER_ORDER.indexOf(a);
        const ib = PAPER_ORDER.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });

    for (const paperId of paperDirs) {
      const paperDir = path.join(subjDir, paperId);
      manifestObj[subjId][paperId] = {};

      const pracFolders = fs
        .readdirSync(paperDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

      pracFolders.forEach((pracId, idx) => {
        const pracDir = path.join(paperDir, pracId);
        // Support direct images inside pracDir AND optional text/ + figures/ subfolders
        const directFiles = listSortedImages(pracDir);
        const subTextFiles = listSortedImages(path.join(pracDir, 'text'), 'text');
        const textFiles = [...subTextFiles, ...directFiles];
        const figureFiles = listSortedImages(path.join(pracDir, 'figures'), 'figures');

        manifestObj[subjId][paperId][pracId] = {
          text: textFiles,
          figures: figureFiles
        };
        totalPracticals += 1;
        totalImages += textFiles.length + figureFiles.length;

        const prev = oldByKey.get(`${paperId}:${pracId}`);
        nextPracticals.push({
          id: pracId,
          paper: paperId,
          stageNo: prev?.stageNo || `STAGE ${String(idx + 1).padStart(2, '0')}`,
          title: prev?.title || prettifySlug(pracId),
          titleBn: prev?.titleBn || '',
          textCount: textFiles.length,
          figureCount: figureFiles.length,
          pageTitles: textFiles.map((_, i) => prev?.pageTitles?.[i] || `Page ${String(i + 1).padStart(2, '0')}`),
          figureTitles: figureFiles.map((_, i) => prev?.figureTitles?.[i] || `Figure ${String(i + 1).padStart(2, '0')}`)
        });
      });
    }

    if (subjMeta) {
      subjMeta.practicals = nextPracticals;
    }
  }

  const tsContent = `export const PRACTICAL_STORAGE_MANIFEST: Record<
  string,
  Record<string, Record<string, { text: string[]; figures: string[] }>>
> = ${JSON.stringify(manifestObj, null, 2)};

export function getPracticalPaths(subject: string, paper: string, practicalId: string) {
  const prac = PRACTICAL_STORAGE_MANIFEST[subject]?.[paper]?.[practicalId];
  if (!prac) return null;

  return {
    textPaths: prac.text.map((rel) => \`\${subject}/\${paper}/\${practicalId}/\${rel}\`),
    figurePaths: prac.figures.map((rel) => \`\${subject}/\${paper}/\${practicalId}/\${rel}\`)
  };
}
`;

  const jsContent = `/**
 * HSC 2027 Science Practical Vault — Subject, 1st/2nd Paper & Stage Metadata
 * Auto-synced with \`local-content/\` via \`npm run sync-content\`.
 */
window.PRACTICALS_DATA = ${JSON.stringify(existingData, null, 2)};
`;

  fs.writeFileSync(MANIFEST_TS, tsContent, 'utf8');
  fs.writeFileSync(PRACTICALS_JS, jsContent, 'utf8');

  console.log(`Synced ${totalPracticals} practicals (${totalImages} total images) from local-content/!`);
  console.log(`  Updated: ${MANIFEST_TS}`);
  console.log(`  Updated: ${PRACTICALS_JS}`);
}

main();
