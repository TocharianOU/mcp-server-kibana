import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { checkSchemaBudget } from "mcp-schema-budget";
import { createKibanaMcpServer } from "../index.js";

describe("Kibana MCP tool schema compatibility & token budget", () => {
  it("keeps all 17 tools described, free of propertyNames errors, and within token budget", async () => {
    const server = await createKibanaMcpServer({
      name: "kibana-mcp-test",
      version: "0.12.2",
      config: { url: "http://localhost:5601", timeout: 60000, maxRetries: 3, defaultSpace: "default" },
    });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "schema-audit", version: "1.0.0" });
    await server.connect(serverTransport);
    await client.connect(clientTransport);

    try {
      const { tools } = await client.listTools();
      expect(tools.length).toBeGreaterThanOrEqual(17);

      const report = checkSchemaBudget(tools, {
        targetDialects: ["mcp-2026-core", "google-gemini", "anthropic-claude"],
        maxTotalTokens: 9500,
        maxToolTokens: 1600,
      });

      const missingDescriptions = report.dialectIssues.filter((i) => i.ruleId === "MSB007");
      const propertyNamesErrors = report.dialectIssues.filter((i) =>
        i.message.includes('"propertyNames"')
      );
      expect(missingDescriptions).toEqual([]);
      expect(propertyNamesErrors).toEqual([]);
      expect(report.budgetViolations).toEqual([]);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
