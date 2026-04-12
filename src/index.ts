#!/usr/bin/env node
/**
 * Election MCP Server
 *
 * 중앙선거관리위원회 Open API를 MCP 프로토콜로 제공합니다.
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ElectionApiClient } from "./lib/api-client.js";
import { registerTools } from "./tool-registry.js";

const VERSION = "1.0.0";

function createServer(): Server {
  const apiKey = process.env.ELECTION_API_KEY || process.env.ODP_SERVICE_KEY;
  if (!apiKey) {
    console.error("ELECTION_API_KEY 환경변수가 설정되지 않았습니다.");
    process.exit(1);
  }

  const client = new ElectionApiClient(apiKey);
  const server = new Server(
    { name: "election-mcp", version: VERSION },
    { capabilities: { tools: {} } }
  );

  registerTools(server, client);
  return server;
}

async function main(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`Election MCP Server v${VERSION} 시작 (STDIO 모드)`);
}

main().catch((error) => {
  console.error("서버 시작 실패:", error);
  process.exit(1);
});
