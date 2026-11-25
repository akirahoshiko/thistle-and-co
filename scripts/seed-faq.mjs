// Turns data/<business>-faq.json into SQL that replaces that business's FAQ. Usage: node scripts/seed-faq.mjs thistle
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const business = process.argv[2] || 'thistle';
const faq = JSON.parse(readFileSync(new URL(`../data/${business}-faq.json`, import.meta.url), 'utf8'));
const q = s => `'${String(s).replace(/'/g, "''")}'`;
const sql = [`DELETE FROM faq_entries WHERE business_id = ${q(business)};`,
  ...faq.map(f => `INSERT INTO faq_entries (business_id, topic, question, answer) VALUES (${q(business)}, ${q(f.topic)}, ${q(f.question)}, ${q(f.answer)});`)].join('\n');
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
writeFileSync(new URL(`./out/seed-${business}.sql`, import.meta.url), sql + '\n');
console.log(`wrote ${faq.length} entries to scripts/out/seed-${business}.sql`);
