import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getFunctionalEnrichment,
  getInteractionPartners,
  getProteinFunctionalAnnotations,
  getProteinNetwork,
  InputError,
  normalizeIdentifiers,
  normalizeSpecies,
  resolveStringIdentifiers,
} from '../dist/core.js';
import { createServer, TOOL_INFO } from '../dist/tools.js';

const mockFetch = async (url) => {
  if (url.includes('/get_string_ids')) {
    return JSON.stringify([
      {
        queryItem: 'TP53',
        stringId: '9606.ENSP00000269305',
        preferredName: 'TP53',
        ncbiTaxonId: 9606,
        taxonName: 'Homo sapiens',
        annotation: 'Cellular tumor antigen p53',
      },
    ]);
  }
  if (url.includes('/interaction_partners')) {
    return JSON.stringify([
      {
        stringId_A: '9606.ENSP00000269305',
        stringId_B: '9606.ENSP00000258149',
        preferredName_A: 'TP53',
        preferredName_B: 'MDM2',
        score: 0.999,
        escore: 0.999,
        dscore: 0.9,
        tscore: 0.99,
        ascore: 0.1,
      },
    ]);
  }
  if (url.includes('/network')) {
    return JSON.stringify([
      {
        stringId_A: '9606.ENSP00000269305',
        stringId_B: '9606.ENSP00000418960',
        preferredName_A: 'TP53',
        preferredName_B: 'BRCA1',
        score: 0.99,
        escore: 0.85,
        dscore: 0.9,
        tscore: 0.95,
      },
    ]);
  }
  if (url.includes('/enrichment')) {
    return JSON.stringify([
      {
        category: 'Process',
        term: 'GO:0071479',
        description: 'Cellular response to ionizing radiation',
        number_of_genes: 3,
        number_of_genes_in_background: 71,
        p_value: 4.49e-8,
        fdr: 0.00055,
        preferredNames: ['TP53', 'BRCA1', 'MDM2'],
      },
    ]);
  }
  if (url.includes('/functional_annotation')) {
    return JSON.stringify([
      {
        category: 'COMPARTMENTS',
        term: 'GOCC:0000785',
        description: 'Chromatin',
        number_of_genes: 1,
        ratio_in_set: 1.0,
        preferredNames: ['TP53'],
      },
    ]);
  }
  throw new Error(`Unexpected mock URL: ${url}`);
};

test('validators check identifiers and species', () => {
  assert.deepEqual(normalizeIdentifiers(['TP53', 'BRCA1'], 2), ['TP53', 'BRCA1']);
  assert.throws(() => normalizeIdentifiers(['TP53'], 2), InputError);
  assert.equal(normalizeSpecies(9606), 9606);
  assert.throws(() => normalizeSpecies(-1), InputError);
});

test('resolveStringIdentifiers maps gene symbols', async () => {
  const res = await resolveStringIdentifiers(mockFetch, { identifiers: ['TP53'] });
  assert.equal(res.matches[0].string_id, '9606.ENSP00000269305');
});

test('getInteractionPartners returns scored partners', async () => {
  const res = await getInteractionPartners(mockFetch, { identifiers: ['TP53'], limit: 5 });
  assert.equal(res.interactions[0].protein_b, 'MDM2');
  assert.equal(res.interactions[0].combined_score, 0.999);
});

test('getProteinNetwork returns interaction edges', async () => {
  const res = await getProteinNetwork(mockFetch, { identifiers: ['TP53', 'BRCA1'] });
  assert.equal(res.edge_count, 1);
  assert.equal(res.edges[0].protein_b, 'BRCA1');
});

test('getFunctionalEnrichment returns enriched terms', async () => {
  const res = await getFunctionalEnrichment(mockFetch, { identifiers: ['TP53', 'BRCA1', 'MDM2'], category: 'Process' });
  assert.equal(res.terms[0].term, 'GO:0071479');
});

test('getProteinFunctionalAnnotations returns annotations', async () => {
  const res = await getProteinFunctionalAnnotations(mockFetch, { identifiers: ['TP53'] });
  assert.equal(res.annotations[0].description, 'Chromatin');
});

test('createServer exposes all 5 tools', () => {
  const server = createServer(mockFetch);
  assert.ok(server);
  assert.equal(TOOL_INFO.length, 5);
});
