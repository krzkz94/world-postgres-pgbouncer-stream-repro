import { defineAgent } from "eve";
import { mockModel } from "eve/evals";

export default defineAgent({
  model: mockModel(({ lastUserMessage, toolResults }) =>
    toolResults.length === 0
      ? { toolCalls: [{ name: "slow", input: { ms: 3000 } }] }
      : `done: ${lastUserMessage}`,
  ),
  experimental: { workflow: { world: "@workflow/world-postgres" } },
});
