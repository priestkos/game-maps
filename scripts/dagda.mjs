import fs from 'node:fs';

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'));

export function addDagdaReferences(pins, sources) {
  const { plates, reference } = read('../src/data/dagda.json');
  const { facts, descriptions } = read('../research/dagda-facts.json');
  for (const pin of pins) {
    if (facts[pin.id]) pin.facts = facts[pin.id];
    if (!pin.description && descriptions[pin.id]) pin.description = descriptions[pin.id];
  }
  const game8 = sources.find(s => s.id === 'game8-map');
  game8.url = plates.find(p => p.src === 'game8-world.webp').sourceUrl;
  const add = (id, name, url, type, role) => {
    if (!sources.some(s => s.url === url)) sources.push({ id, group: 'secondary', name, url, type, role });
  };
  for (const p of plates) add(p.src.split('.')[0], `${p.sourceName} · ${p.title}`, p.sourceUrl, p.tag, p.alt);
  add('dagda-atlas', 'Dagda — The Fortune’s Weave Atlas', reference, 'Reference atlas', 'Atlas places, route details and image archive');
}
