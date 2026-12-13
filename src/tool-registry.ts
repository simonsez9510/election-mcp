/**
 * Election MCP 도구 등록
 *
 * 8개 도구:
 * 1. get_election_codes — 선거 코드 목록 (필수 시작점)
 * 2. get_candidates — 정식 후보자 정보
 * 3. get_preliminary_candidates — 예비후보자 정보
 * 4. get_winners — 당선인 정보
 * 5. get_vote_results — 투·개표 현황 (투표율)
 * 6. get_ballot_results — 개표 결과 (후보별 득표수)
 * 7. get_pledges — 선거공약
 * 8. get_polling_stations — 투표소 정보
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { ElectionApiClient } from "./lib/api-client.js";
import * as electionCodes from "./tools/election-codes.js";
import * as candidates from "./tools/candidates.js";
import * as winners from "./tools/winners.js";
import * as voteResults from "./tools/vote-results.js";
import * as pledges from "./tools/pledges.js";
import * as pollingStations from "./tools/polling-stations.js";
import * as preliminaryCandidates from "./tools/preliminary-candidates.js";
import * as ballotResults from "./tools/ballot-results.js";

interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  handler: (api: ElectionApiClient, args: any) => Promise<any>;
}

const SG_TYPE_DESC =
  "선거종류코드 (0=전체, 1=대통령, 2=국회의원, 3=시도지사, 4=구시군장, 5=시도의원, 6=구시군의원, 7=비례대표시도의원, 8=비례대표구시군의원, 9=교육감)";

const TOOLS: ToolDef[] = [
  {
    name: "get_election_codes",
    description:
      "선거 코드 목록 — 전체 선거 ID, 선거명, 선거일자. ⚠️ 다른 도구 호출 전에 반드시 이 도구로 정확한 sgId를 먼저 확인 (추측 금지, 예: 20260603≠20260601)",
    inputSchema: {
      type: "object",
      properties: {
        pageNo: { type: "number", description: "페이지 번호 (기본 1)" },
        numOfRows: { type: "number", description: "페이지당 건수 (기본 50)" },
      },
    },
    handler: electionCodes.handler,
  },
  {
    name: "get_candidates",
    description: "후보자 정보 조회 — 선거별 후보자의 정당, 성별, 나이, 학력, 경력 등",
    inputSchema: {
      type: "object",
      properties: {
        sgId: { type: "string", description: "선거ID (예: 20220601 = 2022 지방선거, 20240410 = 22대 총선)" },
        sgTypecode: { type: "string", description: SG_TYPE_DESC },
        sdName: { type: "string", description: "시도명 (예: 서울특별시, 인천광역시)" },
        sggName: { type: "string", description: "선거구명 (예: 종로구)" },
        pageNo: { type: "number", description: "페이지 번호 (기본 1)" },
        numOfRows: { type: "number", description: "페이지당 건수 (기본 50)" },
      },
      required: ["sgId", "sgTypecode"],
    },
    handler: candidates.handler,
  },
  {
    name: "get_preliminary_candidates",
    description:
      "예비후보자 정보 조회 — 선거 전 예비후보 등록 현황. 후보자등록 개시일 이후에는 조회 불가. sgId는 반드시 get_election_codes로 먼저 확인",
    inputSchema: {
      type: "object",
      properties: {
        sgId: { type: "string", description: "선거ID — 반드시 get_election_codes로 먼저 확인 (예: 20260603)" },
        sgTypecode: { type: "string", description: SG_TYPE_DESC },
        sdName: { type: "string", description: "시도명 (예: 인천광역시, 경기도)" },
        sggName: { type: "string", description: "선거구명 (예: 서구, 안산시)" },
        pageNo: { type: "number", description: "페이지 번호" },
        numOfRows: { type: "number", description: "페이지당 건수" },
      },
      required: ["sgId", "sgTypecode"],
    },
    handler: preliminaryCandidates.handler,
  },
  {
    name: "get_winners",
    description: "당선인 정보 조회 — 선거별 당선자 명단과 경력",
    inputSchema: {
      type: "object",
      properties: {
        sgId: { type: "string", description: "선거ID" },
        sgTypecode: { type: "string", description: SG_TYPE_DESC },
        sdName: { type: "string", description: "시도명" },
        sggName: { type: "string", description: "선거구명" },
        pageNo: { type: "number", description: "페이지 번호" },
        numOfRows: { type: "number", description: "페이지당 건수" },
      },
      required: ["sgId", "sgTypecode"],
    },
    handler: winners.handler,
  },
  {
    name: "get_vote_results",
    description: "투·개표 현황 조회 — 지역별 투표율, 개표 결과",
    inputSchema: {
      type: "object",
      properties: {
        sgId: { type: "string", description: "선거ID" },
        sgTypecode: { type: "string", description: SG_TYPE_DESC },
        sdName: { type: "string", description: "시도명" },
        wiwName: { type: "string", description: "구시군명" },
        pageNo: { type: "number", description: "페이지 번호" },
        numOfRows: { type: "number", description: "페이지당 건수" },
      },
      required: ["sgId", "sgTypecode"],
    },
    handler: voteResults.handler,
  },
  {
    name: "get_ballot_results",
    description:
      "개표 결과 조회 — 후보자별 득표수·득표율 (지역별 상세). 대통령·시도지사·구시군장·국회의원·시도의원·구시군의원·교육감 등 전 선거 지원",
    inputSchema: {
      type: "object",
      properties: {
        sgId: { type: "string", description: "선거ID (예: 20220601)" },
        sgTypecode: { type: "string", description: SG_TYPE_DESC },
        sdName: { type: "string", description: "시도명 (예: 경기도)" },
        sggName: { type: "string", description: "선거구명 (예: 안산시) — 구시군장/의원 선거 시 사용" },
        wiwName: { type: "string", description: "구시군명 (예: 안산시상록구) — 하위 지역 필터" },
        pageNo: { type: "number", description: "페이지 번호" },
        numOfRows: { type: "number", description: "페이지당 건수" },
      },
      required: ["sgId", "sgTypecode"],
    },
    handler: ballotResults.handler,
  },
  {
    name: "get_pledges",
    description:
      "선거공약 조회 — 특정 후보자의 공약. get_candidates에서 얻은 huboid를 cnddtId로 사용",
    inputSchema: {
      type: "object",
      properties: {
        sgId: { type: "string", description: "선거ID" },
        sgTypecode: { type: "string", description: SG_TYPE_DESC },
        cnddtId: { type: "string", description: "후보자ID (get_candidates 응답의 huboid)" },
        pageNo: { type: "number", description: "페이지 번호" },
        numOfRows: { type: "number", description: "페이지당 건수" },
      },
      required: ["sgId", "sgTypecode", "cnddtId"],
    },
    handler: pledges.handler,
  },
  {
    name: "get_polling_stations",
    description: "투표소 정보 조회 — 사전투표소 + 선거일 투표소",
    inputSchema: {
      type: "object",
      properties: {
        sgId: { type: "string", description: "선거ID" },
        sdName: { type: "string", description: "시도명 (예: 서울특별시) — 필수" },
        wiwName: { type: "string", description: "구시군명" },
        pageNo: { type: "number", description: "페이지 번호" },
        numOfRows: { type: "number", description: "페이지당 건수" },
      },
      required: ["sgId", "sdName"],
    },
    handler: pollingStations.handler,
  },
];

export function registerTools(server: Server, client: ElectionApiClient): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const tool = TOOLS.find((t) => t.name === name);
    const knownTool = tool;
    const allowedArgs = Object.keys((knownTool?.inputSchema as { properties?: Record<string, unknown> } | undefined)?.properties ?? {});
    const unknownArgs = knownTool && args && typeof args === "object" ? Object.keys(args).filter((k) => !allowedArgs.includes(k)) : [];
    if (unknownArgs.length > 0) {
      const text =
        allowedArgs.length > 0
          ? `인자 오류 — 알 수 없는 인자: ${unknownArgs.join(", ")} (허용: ${allowedArgs.join(", ")}). 스키마의 인자 이름으로 다시 호출하십시오.`
          : `인자 오류 — 알 수 없는 인자: ${unknownArgs.join(", ")}. 이 도구는 인자를 받지 않으니 인자 없이 다시 호출하십시오.`;
      return { content: [{ type: "text" as const, text }], isError: true };
    }

    if (!tool) {
      return {
        content: [{ type: "text", text: `알 수 없는 도구: ${name}` }],
        isError: true,
      };
    }

    return tool.handler(client, args || {});
  });
}
