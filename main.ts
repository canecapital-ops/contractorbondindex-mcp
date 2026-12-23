// Deno / Deno Deploy entry: deno run -A main.ts  (PORT env optional on non-Deploy hosts)
import { handleFetch } from "./src/handler.mjs";
Deno.serve((req: Request) => handleFetch(req));
