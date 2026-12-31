// Collects the texts written inside the public pages, so that staff can edit them. Run it after changing such a text:
//   npm run texts
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import ts from 'typescript';

const root = 'src/app/[lang]/(site)';
const files = readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.tsx') && !f.startsWith('account')).map((f) => join(root, f));
const place = (file) => {
  const dir = relative(root, file).split(sep).slice(0, -1);
  if (file.endsWith('layout.tsx')) return 'menu';
  if (!dir.length) return 'home';
  return dir[0] === 'accreditation' && dir[1] ? 'shared' : dir[0];
};
const out = {};
const take = (file, id) => {
  const lit = (n) => (n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : undefined);
  const visit = (n) => {
    if (ts.isObjectLiteralExpression(n)) {
      const p = Object.fromEntries(n.properties.filter(ts.isPropertyAssignment).map((q) => [q.name.getText(), lit(q.initializer)]));
      if (p.en && p.ar && p.en !== p.ar && !(out[id] ??= []).some((t) => t.en === p.en && t.ar === p.ar)) out[id].push({ en: p.en, ar: p.ar });
    }
    ts.forEachChild(n, visit);
  };
  visit(ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
};
for (const f of files) take(f, place(f));
take('src/components/ui.tsx', 'shared');
take('src/components/RecordResult.tsx', 'verify');
delete out['[...rest]'];
writeFileSync('src/content/inline-texts.json', `${JSON.stringify(out, null, 1)}\n`);
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.length}`).join(', '));
