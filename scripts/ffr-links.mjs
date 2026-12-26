const unique = ids => ids.length === new Set(ids).size;
const title = name => name.replaceAll('’', "'");

export function checkLinks({ quests, pins, contradictions }, check) {
  const byId = new Map(quests.map(q => [q.id, q]));
  const notes = new Set(contradictions.map(c => c.id));
  check(byId.size === quests.length, 'Resonance quest IDs are unique');
  check(notes.size === contradictions.length, 'Resonance contradiction IDs are unique');
  check(quests.every(q => pins.some(pin => pin.id === q.pinId && pin.questIds?.includes(q.id))),
    'every quest resolves to a pin that references it back');
  check(pins.every(({ id, questIds = [] }) => unique(questIds) && questIds.every(q => byId.get(q)?.pinId === id)),
    'each pin lists only its own quests, once each');
  check(quests.every(({ contradictionIds }) => unique(contradictionIds) && contradictionIds.every(id => notes.has(id))),
    'each quest lists existing contradictions, once each');

  // General notes have no quest. Shared notes name one quest but may appear on several.
  for (const note of contradictions) {
    if (note.quest === null) continue;
    const matches = quests.filter(q => title(q.name) === title(note.quest));
    check(matches.length === 1 && matches[0].contradictionIds.includes(note.id),
      `${note.id}: ${note.quest} exists and links back to the contradiction`);
  }
}
