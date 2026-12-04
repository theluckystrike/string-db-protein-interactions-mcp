import type { FetchText } from './types.js';

export const REPO = 'string-db-protein-interactions-mcp';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=gh.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

const API_BASE = 'https://string-db.org/api/json';
const CALLER_IDENTITY = 'mcpstamp_string_db_mcp';

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

function clampLimit(n: number | undefined, def = 10, max = 50): number {
  if (n === undefined || Number.isNaN(n)) return def;
  return Math.max(1, Math.min(max, Math.floor(n)));
}

export function normalizeIdentifiers(list: string[], minCount = 1): string[] {
  const cleaned = (Array.isArray(list) ? list : [])
    .map((s) => String(s ?? '').trim())
    .filter((s) => s.length >= 2);
  if (cleaned.length < minCount) {
    throw new InputError(`Provide at least ${minCount} valid protein or gene identifier(s).`);
  }
  return cleaned.slice(0, 50);
}

export function normalizeSpecies(species: number | undefined): number {
  const s = species === undefined ? 9606 : Math.floor(species);
  if (!Number.isFinite(s) || s <= 0) {
    throw new InputError(`Invalid NCBI species taxonomy ID "${species}". Expected positive integer like 9606.`);
  }
  return s;
}

export async function resolveStringIdentifiers(
  fetchText: FetchText,
  args: { identifiers: string[]; species?: number; limit?: number }
) {
  const ids = normalizeIdentifiers(args.identifiers, 1);
  const species = normalizeSpecies(args.species);
  const limit = clampLimit(args.limit, 5, 20);
  const params = new URLSearchParams({
    identifiers: ids.join('\r'),
    species: String(species),
    limit: String(limit),
    caller_identity: CALLER_IDENTITY,
  });
  const text = await fetchText(`${API_BASE}/get_string_ids?${params.toString()}`, { cacheTtl: 1800 });
  const raw = JSON.parse(text);
  const list = Array.isArray(raw) ? raw : [];
  const matches = list.map((m: any) => ({
    query_item: m.queryItem ?? null,
    string_id: m.stringId ?? '',
    preferred_name: m.preferredName ?? '',
    ncbi_taxon_id: m.ncbiTaxonId ?? species,
    taxon_name: m.taxonName ?? null,
    annotation: m.annotation ?? null,
  }));
  return {
    summary: `Resolved ${matches.length} STRING protein identifier(s) for ${ids.join(', ')} (species ${species}).`,
    species,
    returned: matches.length,
    matches,
  };
}

export async function getInteractionPartners(
  fetchText: FetchText,
  args: { identifiers: string[]; species?: number; required_score?: number; limit?: number }
) {
  const ids = normalizeIdentifiers(args.identifiers, 1);
  const species = normalizeSpecies(args.species);
  const limit = clampLimit(args.limit, 10, 50);
  const params = new URLSearchParams({
    identifiers: ids.join('\r'),
    species: String(species),
    limit: String(limit),
    caller_identity: CALLER_IDENTITY,
  });
  if (args.required_score !== undefined) {
    const score = Math.max(0, Math.min(1000, Math.floor(args.required_score)));
    params.set('required_score', String(score));
  }
  const text = await fetchText(`${API_BASE}/interaction_partners?${params.toString()}`, { cacheTtl: 1800 });
  const raw = JSON.parse(text);
  const list = Array.isArray(raw) ? raw : [];
  const interactions = list.map((e: any) => ({
    protein_a: e.preferredName_A ?? e.stringId_A ?? '',
    protein_b: e.preferredName_B ?? e.stringId_B ?? '',
    string_id_a: e.stringId_A ?? '',
    string_id_b: e.stringId_B ?? '',
    combined_score: e.score ?? null,
    experimental_score: e.escore ?? null,
    database_score: e.dscore ?? null,
    textmining_score: e.tscore ?? null,
    coexpression_score: e.ascore ?? null,
  }));
  return {
    summary: `Found ${interactions.length} STRING interaction partner(s) for ${ids.join(', ')} (species ${species}).`,
    species,
    returned: interactions.length,
    interactions,
  };
}

export async function getProteinNetwork(
  fetchText: FetchText,
  args: { identifiers: string[]; species?: number; required_score?: number; network_type?: string }
) {
  const ids = normalizeIdentifiers(args.identifiers, 2);
  const species = normalizeSpecies(args.species);
  const params = new URLSearchParams({
    identifiers: ids.join('\r'),
    species: String(species),
    caller_identity: CALLER_IDENTITY,
  });
  if (args.required_score !== undefined) {
    const score = Math.max(0, Math.min(1000, Math.floor(args.required_score)));
    params.set('required_score', String(score));
  }
  if (args.network_type === 'physical' || args.network_type === 'functional') {
    params.set('network_type', args.network_type);
  }
  const text = await fetchText(`${API_BASE}/network?${params.toString()}`, { cacheTtl: 1800 });
  const raw = JSON.parse(text);
  const list = Array.isArray(raw) ? raw : [];
  const edges = list.map((e: any) => ({
    protein_a: e.preferredName_A ?? e.stringId_A ?? '',
    protein_b: e.preferredName_B ?? e.stringId_B ?? '',
    string_id_a: e.stringId_A ?? '',
    string_id_b: e.stringId_B ?? '',
    combined_score: e.score ?? null,
    experimental_score: e.escore ?? null,
    database_score: e.dscore ?? null,
    textmining_score: e.tscore ?? null,
  }));
  return {
    summary: `Retrieved ${edges.length} interaction edge(s) among ${ids.length} proteins (species ${species}).`,
    species,
    input_count: ids.length,
    edge_count: edges.length,
    edges,
  };
}

export async function getFunctionalEnrichment(
  fetchText: FetchText,
  args: { identifiers: string[]; species?: number; category?: string; limit?: number }
) {
  const ids = normalizeIdentifiers(args.identifiers, 2);
  const species = normalizeSpecies(args.species);
  const limit = clampLimit(args.limit, 15, 50);
  const params = new URLSearchParams({
    identifiers: ids.join('\r'),
    species: String(species),
    caller_identity: CALLER_IDENTITY,
  });
  const text = await fetchText(`${API_BASE}/enrichment?${params.toString()}`, { cacheTtl: 1800 });
  const raw = JSON.parse(text);
  let list = Array.isArray(raw) ? raw : [];
  if (args.category && args.category.trim()) {
    const cat = args.category.trim().toLowerCase();
    list = list.filter((item: any) => String(item.category ?? '').toLowerCase() === cat);
  }
  const terms = list.slice(0, limit).map((t: any) => ({
    category: t.category ?? '',
    term: t.term ?? '',
    description: t.description ?? '',
    gene_count: t.number_of_genes ?? null,
    background_count: t.number_of_genes_in_background ?? null,
    p_value: t.p_value ?? null,
    fdr: t.fdr ?? null,
    matched_genes: Array.isArray(t.preferredNames) ? t.preferredNames : [],
  }));
  return {
    summary: `Found ${terms.length} enriched functional term(s) for ${ids.length} proteins (species ${species}).`,
    species,
    returned: terms.length,
    terms,
  };
}

export async function getProteinFunctionalAnnotations(
  fetchText: FetchText,
  args: { identifiers: string[]; species?: number; category?: string; limit?: number }
) {
  const ids = normalizeIdentifiers(args.identifiers, 1);
  const species = normalizeSpecies(args.species);
  const limit = clampLimit(args.limit, 20, 50);
  const params = new URLSearchParams({
    identifiers: ids.join('\r'),
    species: String(species),
    caller_identity: CALLER_IDENTITY,
  });
  const text = await fetchText(`${API_BASE}/functional_annotation?${params.toString()}`, { cacheTtl: 1800 });
  const raw = JSON.parse(text);
  let list = Array.isArray(raw) ? raw : [];
  if (args.category && args.category.trim()) {
    const cat = args.category.trim().toLowerCase();
    list = list.filter((item: any) => String(item.category ?? '').toLowerCase() === cat);
  }
  const annotations = list.slice(0, limit).map((a: any) => ({
    category: a.category ?? '',
    term: a.term ?? '',
    description: a.description ?? '',
    gene_count: a.number_of_genes ?? null,
    ratio_in_set: a.ratio_in_set ?? null,
    matched_genes: Array.isArray(a.preferredNames) ? a.preferredNames : [],
  }));
  return {
    summary: `Retrieved ${annotations.length} functional annotation(s) for ${ids.join(', ')} (species ${species}).`,
    species,
    returned: annotations.length,
    annotations,
  };
}
