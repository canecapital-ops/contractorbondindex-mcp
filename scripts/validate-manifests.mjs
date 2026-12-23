import Ajv2020 from "ajv/dist/2020.js";
import { readFileSync } from "node:fs";
const ajv = new Ajv2020({ strict: false, allErrors: true });
for (const [schema, file] of [["plugin", "plugin/contractorbondindex/plugin.json"], ["mcp", "plugin/contractorbondindex/mcp.json"]]) {
  const s = JSON.parse(readFileSync(`/tmp/${schema}.schema.json`, "utf8"));
  const validate = ajv.compile(s);
  const ok = validate(JSON.parse(readFileSync(file, "utf8")));
  console.log(file, ok ? "VALID" : "INVALID " + JSON.stringify(validate.errors));
}
