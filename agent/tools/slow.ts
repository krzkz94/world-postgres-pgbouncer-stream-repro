import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description: "Waits.",
  inputSchema: z.object({ ms: z.number() }),
  async execute({ ms }) {
    await new Promise((r) => setTimeout(r, ms));
    return { waited: ms };
  },
});
