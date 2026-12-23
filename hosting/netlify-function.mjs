// Netlify Functions entry (free tier). NOT DEPLOYED.
// netlify.toml: [functions] directory = "hosting"; redirect /mcp -> /.netlify/functions/netlify-function
import { handleFetch } from "../src/handler.mjs";
export default async (request) => handleFetch(request);
export const config = { path: ["/mcp", "/health"] };
