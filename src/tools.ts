import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getFunctionalEnrichment,
  getInteractionPartners,
  getProteinFunctionalAnnotations,
  getProteinNetwork,
  InputError,
  REPO,
  resolveStringIdentifiers,
} from './core.js';
import type { FetchText } from './types.js';

export const VERSION = '1.0.1';

export const META = {
  alias: 'string-db-protein-interactions',
  metaDescription:
    'Zero-key STRING-db MCP server for protein-protein interaction networks, high-confidence partners, identifier resolution, functional enrichment, and annotations.',
  intro:
    'Live STRING-db REST API queries for protein-protein interaction networks, interaction partners, GO/KEGG/Reactome functional enrichment, and protein annotations.',
};

export const TOOL_INFO = [
  {
    name: 'resolve_string_identifiers',
    blurb: 'Map gene symbols or protein accessions to canonical STRING protein IDs and descriptions.',
  },
  {
    name: 'get_interaction_partners',
    blurb: 'Retrieve top protein-protein interaction partners with combined and evidence channel scores.',
  },
  {
    name: 'get_protein_network',
    blurb: 'Compute the protein-protein interaction network among two or more proteins.',
  },
  {
    name: 'get_functional_enrichment',
    blurb: 'Run GO, KEGG, Reactome, Pfam, and Disease functional enrichment for a set of proteins.',
  },
  {
    name: 'get_protein_functional_annotations',
    blurb: 'Retrieve GO terms, cellular compartments, pathways, and tissue annotations for proteins.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok(data: Record<string, unknown> & { summary: string }) {
  return {
    content: [{ type: 'text' as const, text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: `${e instanceof InputError ? 'Error' : 'Upstream STRING-db error'}: ${msg}` }],
  };
}

const wrap = <A>(fn: (a: A) => Promise<Record<string, unknown> & { summary: string }>) => async (a: A) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText: FetchText): McpServer {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'resolve_string_identifiers',
    {
      title: 'Resolve STRING protein identifiers',
      description:
        'Map gene symbols, UniProt IDs, or protein names (e.g. ["TP53", "BRCA1"]) to canonical STRING IDs and functional descriptions.',
      inputSchema: {
        identifiers: z.array(z.string().min(2)).min(1).describe('List of gene symbols or protein IDs (e.g. ["TP53"]).'),
        species: z.number().int().positive().optional().describe('NCBI taxonomy ID (default 9606 for Homo sapiens).'),
        limit: z.number().int().min(1).max(20).optional().describe('Maximum matches per query item (default 5, max 20).'),
      },
      annotations: { title: 'Resolve STRING protein identifiers', ...RO },
    },
    wrap((a: any) => resolveStringIdentifiers(fetchText, a))
  );

  server.registerTool(
    'get_interaction_partners',
    {
      title: 'Get STRING interaction partners',
      description:
        'Retrieve top protein-protein interaction partners for one or more proteins, including combined, experimental, database, coexpression, and textmining scores.',
      inputSchema: {
        identifiers: z.array(z.string().min(2)).min(1).describe('List of gene symbols or STRING IDs (e.g. ["TP53"]).'),
        species: z.number().int().positive().optional().describe('NCBI taxonomy ID (default 9606 for Homo sapiens).'),
        required_score: z.number().int().min(0).max(1000).optional().describe('Minimum interaction confidence score 0-1000 (e.g. 700 for high confidence).'),
        limit: z.number().int().min(1).max(50).optional().describe('Maximum interaction partners to return (default 10, max 50).'),
      },
      annotations: { title: 'Get STRING interaction partners', ...RO },
    },
    wrap((a: any) => getInteractionPartners(fetchText, a))
  );

  server.registerTool(
    'get_protein_network',
    {
      title: 'Get STRING protein interaction network',
      description:
        'Retrieve all protein-protein interaction edges among a list of 2 or more proteins in STRING-db.',
      inputSchema: {
        identifiers: z.array(z.string().min(2)).min(2).describe('List of 2 or more gene symbols or STRING IDs (e.g. ["TP53", "BRCA1", "MDM2"]).'),
        species: z.number().int().positive().optional().describe('NCBI taxonomy ID (default 9606 for Homo sapiens).'),
        required_score: z.number().int().min(0).max(1000).optional().describe('Minimum interaction score 0-1000.'),
        network_type: z.enum(['functional', 'physical']).optional().describe('Network type: "functional" (default) or "physical".'),
      },
      annotations: { title: 'Get STRING protein interaction network', ...RO },
    },
    wrap((a: any) => getProteinNetwork(fetchText, a))
  );

  server.registerTool(
    'get_functional_enrichment',
    {
      title: 'Run STRING functional enrichment',
      description:
        'Compute statistically enriched Gene Ontology (Process, Function, Component), KEGG, Reactome, Pfam, and Disease terms for a set of proteins.',
      inputSchema: {
        identifiers: z.array(z.string().min(2)).min(2).describe('List of 2 or more gene symbols or STRING IDs (e.g. ["TP53", "BRCA1", "MDM2"]).'),
        species: z.number().int().positive().optional().describe('NCBI taxonomy ID (default 9606 for Homo sapiens).'),
        category: z.string().optional().describe('Optional enrichment category filter (e.g. "Process", "KEGG", "RCTM", "DISEASES").'),
        limit: z.number().int().min(1).max(50).optional().describe('Maximum enriched terms to return (default 15, max 50).'),
      },
      annotations: { title: 'Run STRING functional enrichment', ...RO },
    },
    wrap((a: any) => getFunctionalEnrichment(fetchText, a))
  );

  server.registerTool(
    'get_protein_functional_annotations',
    {
      title: 'Get STRING protein functional annotations',
      description:
        'Retrieve Gene Ontology, cellular compartment, pathway, and tissue functional annotations mapped to one or more proteins in STRING-db.',
      inputSchema: {
        identifiers: z.array(z.string().min(2)).min(1).describe('List of gene symbols or STRING IDs (e.g. ["TP53"]).'),
        species: z.number().int().positive().optional().describe('NCBI taxonomy ID (default 9606 for Homo sapiens).'),
        category: z.string().optional().describe('Optional category filter (e.g. "Process", "Function", "COMPARTMENTS", "TISSUES").'),
        limit: z.number().int().min(1).max(50).optional().describe('Maximum annotations to return (default 20, max 50).'),
      },
      annotations: { title: 'Get STRING protein functional annotations', ...RO },
    },
    wrap((a: any) => getProteinFunctionalAnnotations(fetchText, a))
  );

  return server;
}
