# string-db-protein-interactions-mcp

Zero-key STRING-db protein interaction server over Model Context Protocol (MCP). Systems biologists, target discovery scientists, and network pharmacology teams can resolve canonical STRING IDs, inspect high-confidence interaction partners, build multi-protein networks, and run Gene Ontology or KEGG enrichment without an API key or account. It runs over Streamable HTTP right away.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free Cloudflare Worker endpoint.

```text
https://string-db-protein-interactions-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `resolve_string_identifiers` | Map gene symbols or protein accessions to canonical STRING protein IDs and descriptions |
| `get_interaction_partners` | Retrieve top protein-protein interaction partners with combined and evidence channel scores |
| `get_protein_network` | Compute protein-protein interaction edges among two or more proteins |
| `get_functional_enrichment` | Run GO, KEGG, Reactome, Pfam, and Disease enrichment analysis for a protein set |
| `get_protein_functional_annotations` | Retrieve GO terms, cellular compartments, pathways, and tissue annotations for proteins |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "string-db-protein-interactions": {
      "url": "https://string-db-protein-interactions-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run the server locally on Node 20 or newer over stdio.

```bash
npm install
npm run build
npm start
```

## Compliance and reliability

Every upstream request queries `https://string-db.org/api/json/` with `Accept: application/json`, a clear `User-Agent` header (`mcpstamp-string-db/1.0`), a `caller_identity` tag, and automatic retry on transient network or 5xx faults. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream errors don't stay cached. All five tools declare read-only, non-destructive, idempotent, open-world annotations.

## More MCP servers and readiness check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.string-db-protein-interactions-mcp) with hosted commercial servers and priority endpoints.
