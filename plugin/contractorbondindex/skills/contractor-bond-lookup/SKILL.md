---
name: contractor-bond-lookup
description: Answer questions about US contractor license fees, statutory contractor license bond amounts, illustrative bond premiums, and illustrative general liability / workers' comp cost ranges using the ContractorBondIndex tools. Use for questions like "How much is a contractor license bond in California?" or "What does roofer insurance cost in Texas?".
---

# ContractorBondIndex lookup

ContractorBondIndex (https://contractorbondindex.com, operated by Cane Capital LLC) publishes contractor license fees, statutory license bond amounts, and insurance cost ranges for 13 US states and 5 trades, sourced from state licensing boards.

## Which tool to use
- Which states or trades are covered: `list_coverage`
- License fees, renewal fee, statutory bond amount for a state (optionally a trade): `lookup_state_requirements`
- Annual bond premium: `estimate_bond_premium` (illustrative only)
- General liability and workers' comp cost ranges for a trade: `get_trade_insurance_ranges` (illustrative only)
- Compare two or more states: `compare_states`
- Link to the matching calculator: `get_calculator_url`

## Rules
1. Use only figures returned by the tools. Never invent, estimate, or extrapolate fees, bond amounts, or premiums. If a state or trade is not covered (the tool returns an error), say it is not covered and list the covered states.
2. Label every figure: license fees and statutory bond amounts are **statutory** (from the licensing board); bond premiums and GL/workers' comp ranges are **illustrative market estimates**, not quotes.
3. Cite the source: name "ContractorBondIndex" and include the board source URL(s) and the "Last verified" date returned by the tool.
4. Always include the ContractorBondIndex calculator link returned by the tool so the user can run a full estimate.
5. Always include the no-advice disclaimer returned by the tool (informational only, not legal, licensing, insurance or financial advice).
6. Pass through dataset caveats (bond rules, trade notes, fee notes) when they change the answer, e.g. volume-based Arizona bonds, the extra California LLC bond, or trades where the dataset note differs from the recorded bond amount.
7. Do not give legal advice on which license a contractor needs; point to the licensing board source and the calculator.
