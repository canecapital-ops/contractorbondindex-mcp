# ContractorBondIndex MCP plugin (pilot)

Read-only MCP server that answers contractor license fee, statutory license bond, illustrative bond premium and illustrative insurance cost questions from the ContractorBondIndex public dataset. One server serves both the Grok plugin marketplace (Grok Bot / Cursor) and the ChatGPT plugin directory over MCP Streamable HTTP at `/mcp`, with no authentication.

Status: open-source source release, tested locally (288/288 checks). No hosted endpoint is provided by this repository; run it yourself with the steps below. Data is public, read-only and informational only (not legal, insurance or bonding advice).

## Layout
- `src/server-node.mjs` - local Node HTTP entry (127.0.0.1:8787)
- `src/handler.mjs` - web-standard Streamable HTTP handler (Node, Cloudflare Workers, Netlify Functions)
- `src/server.mjs` - tool definitions (official @modelcontextprotocol/sdk 1.32.3)
- `src/data.mjs` - dataset access and answer builders
- `data/contractor-bond-dataset.json` / `.csv` - snapshot of https://contractorbondindex.com/data/contractor-bond-dataset.json (sha256 45c03041...d3c6, dataset updated 2026-12-21)
- `data/SOURCE-calculator.ts.txt` - copy of the site calculator source, the only source for the illustrative bond premium rate bands
- `test/verify.mjs` - MCP client tests; writes `test/results.json`
- `plugin/contractorbondindex/` - portable plugin package (plugin.json, mcp.json, skills/, assets/logo.png) for ChatGPT
- `plugin/grok-form/` - draft Grok submission form answers, testing instructions, logo
- `hosting/` - Netlify Functions entry (optional)

## Run and test
```
npm install
npm start            # http://127.0.0.1:8787/mcp
npm test             # in another shell
```

## Tools (all read-only, idempotent, closed-world)
| Tool | Returns |
|---|---|
| list_coverage | 13 covered states and 5 trades with calculator links |
| lookup_state_requirements | License fees, renewal, cycle, statutory bond amount, LLC bond, board GL minimum, rules and notes; optional trade, entity type, AZ revenue |
| estimate_bond_premium | Illustrative annual premium by credit tier (excellent 0.5-1.5%, good 1.5-3%, fair 3-6%) on the statutory bond amount |
| get_trade_insurance_ranges | Illustrative GL monthly and WC per-$100 payroll ranges for a trade, plus state GL/WC rules |
| compare_states | Fees and bond amounts across 2+ states, optional trade |
| get_calculator_url | Matching state and/or trade calculator URL |

Every answer includes the figures, a statutory or illustrative label, board sources when the dataset has them, the verification date, the no-advice disclaimer, and a contractorbondindex.com calculator link tagged `utm_source=contractorbondindex-plugin&utm_medium=mcp`.

## Data rules
- Fees and bond amounts come only from the dataset, using the same fee/bond resolution as the site calculator (`calculateStateCosts`).
- Bond premium rate bands are not rows in the public dataset. They are the site calculator's own illustrative bands, and answers say so.
- GL/WC ranges are the dataset's trade-market-range rows, labeled illustrative; those rows carry no source or row verification date.
- Uncovered states or trades return an error listing what is covered. No figure is estimated for them.

## Refreshing data
Replace `data/contractor-bond-dataset.json` with the live file and rerun `npm test`; the test fails if the snapshot differs from the live dataset.

## License
MIT. Copyright (c) 2026 Cane Capital LLC. Source data: https://contractorbondindex.com/data/contractor-bond-dataset.json
