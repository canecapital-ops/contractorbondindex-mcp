# ContractorBondIndex plugin - testing instructions (draft for reviewers)

The server is read-only, needs no authentication, and collects no user data.

## Local test (no hosting needed)
1. `npm install`
2. `npm start` (serves MCP Streamable HTTP at http://127.0.0.1:8787/mcp; health at /health)
3. `npm test` - calls every tool with the official MCP client and checks answers against the dataset (and the live public dataset).

## Tool checks
| Prompt | Expected tool | Expected result |
|---|---|---|
| Which states and trades do you cover? | list_coverage | 13 states (AZ CA CO FL GA IL MI NV NY NC OR TX WA), 5 trades |
| What are the California contractor license fees and bond amount? | lookup_state_requirements {state: "California"} | $450 application, $200 initial (sole), $450 renewal, $25,000 statutory bond; CSLB source; verified 2026-12-20 |
| California LLC contractor fees? | lookup_state_requirements {state:"CA", entity_type:"entity"} | $450 + $350 initial, $700 renewal, $25,000 bond + $100,000 LLC bond |
| Texas HVAC license cost? | lookup_state_requirements {state:"TX", trade:"hvac"} | $115 application, $75 renewal, $0 bond |
| Premium on a California contractor bond with good credit? | estimate_bond_premium {state:"CA", credit_tier:"good"} | $375-$750/yr, labeled illustrative estimate |
| Typical roofer insurance cost? | get_trade_insurance_ranges {trade:"roofer"} | GL $140-$350/month, WC $11-$26 per $100 payroll, illustrative |
| Compare electricians in CA, TX and WA | compare_states | CA $25,000 bond, TX $0, WA $15,000 |
| Link to the Texas calculator | get_calculator_url {state:"TX"} | https://contractorbondindex.com/texas-contractor-license-bond-calculator/ |
| Ohio contractor bond? | lookup_state_requirements {state:"Ohio"} | Error: not covered; lists covered states; no figure |
