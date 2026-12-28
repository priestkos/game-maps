import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8')
  .replaceAll('\r\n', '\n');

test('Pages and OIDC writes are confined to deployment', () => {
  const [defaults, build, deploy] = workflow.split(/^  (?:build|deploy):$/m);
  assert.match(defaults, /^permissions: \{\}$/m);
  assert.match(build, /^    permissions:\n      contents: read\n      pages: read\n    steps:/m);
  assert.match(deploy, /^    permissions:\n      pages: write\n      id-token: write\n    needs: build$/m);
  assert.equal(workflow.match(/permissions:/g).length, 3);
});

test('direct Pages workflow actions use reviewed release commits', () => {
  const actions = [...workflow.matchAll(/\buses:\s*([^\n#]+)/g)].map(match => match[1].trim());
  assert.deepEqual(actions, [
    'actions/checkout@11d5960a326750d5838078e36cf38b85af677262',
    'actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020',
    'actions/configure-pages@983d7736d9b0ae728b81ab479565c72886d7745b',
    'actions/upload-pages-artifact@56afc609e74202658d3ffba0e8f6dda462b719fa',
    'actions/deploy-pages@d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e',
  ]);
});
