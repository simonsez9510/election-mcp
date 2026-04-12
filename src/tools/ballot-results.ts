/**
 * 개표 결과 조회 (VoteXmntckInfoInqireService2/getXmntckSttusInfoInqire)
 *
 * 후보자별 득표수·득표율을 지역(시도/구시군) 단위로 반환.
 * 응답의 jd01~50=정당, hbj01~50=후보자명, dugsu01~50=득표수.
 */
import { z } from "zod";
import { ElectionApiClient, truncateResponse } from "../lib/api-client.js";

export const schema = z.object({
  sgId: z.string().describe("선거ID (예: 20220601)"),
  sgTypecode: z.string().describe("선거종류코드"),
  sdName: z.string().optional().describe("시도명 (예: 경기도)"),
  sggName: z.string().optional().describe("선거구명 (예: 안산시) — 구시군장/의원 선거 시 사용"),
  wiwName: z.string().optional().describe("구시군명 (예: 안산시상록구) — 하위 지역 필터"),
  pageNo: z.number().default(1).describe("페이지 번호"),
  numOfRows: z.number().default(50).describe("페이지당 건수"),
});

export type Input = z.infer<typeof schema>;

/** jd01~50, hbj01~50, dugsu01~50 → 후보 배열로 변환 */
function parseCandidates(row: Record<string, unknown>) {
  const candidates: { giho: number; party: string; name: string; votes: number }[] = [];
  for (let i = 1; i <= 50; i++) {
    const key = String(i).padStart(2, "0");
    const name = row[`hbj${key}`] as string | undefined;
    if (!name) break;
    candidates.push({
      giho: i,
      party: (row[`jd${key}`] as string) || "",
      name,
      votes: Number(row[`dugsu${key}`]) || 0,
    });
  }
  return candidates;
}

function formatBallotRows(rows: Record<string, unknown>[], title: string): string {
  if (!rows || rows.length === 0) {
    return `[${title}] 조회 결과가 없습니다.`;
  }

  const lines: string[] = [`## ${title} (${rows.length}건)`];

  for (const row of rows) {
    const region = `${row.sdName || ""} ${row.sggName || ""} ${row.wiwName || ""}`.trim();
    const sunsu = Number(row.sunsu) || 0;
    const tusu = Number(row.tusu) || 0;
    const yutusu = Number(row.yutusu) || 0;
    const mutusu = Number(row.mutusu) || 0;

    lines.push("---");
    lines.push(`### ${region}`);
    lines.push(`- 선거인수: ${sunsu.toLocaleString()} / 투표수: ${tusu.toLocaleString()} / 유효: ${yutusu.toLocaleString()} / 무효: ${mutusu.toLocaleString()}`);

    const candidates = parseCandidates(row);
    if (candidates.length > 0) {
      lines.push("");
      lines.push("| 기호 | 후보 | 정당 | 득표수 | 득표율 |");
      lines.push("|------|------|------|--------|--------|");
      for (const c of candidates) {
        const rate = yutusu > 0 ? ((c.votes / yutusu) * 100).toFixed(1) : "0.0";
        lines.push(`| ${c.giho} | ${c.name} | ${c.party} | ${c.votes.toLocaleString()} | ${rate}% |`);
      }
    }
  }

  return lines.join("\n");
}

export async function handler(api: ElectionApiClient, args: Input) {
  try {
    const result = await api.call("VoteXmntckInfoInqireService2", "getXmntckSttusInfoInqire", {
      sgId: args.sgId,
      sgTypecode: args.sgTypecode,
      sdName: args.sdName,
      sggName: args.sggName,
      wiwName: args.wiwName,
      pageNo: args.pageNo,
      numOfRows: args.numOfRows,
    });

    const title = `개표 결과 - ${args.sgId} (전체 ${result.totalCount || 0}건)`;
    const text = truncateResponse(
      formatBallotRows((result.items || []) as Record<string, unknown>[], title)
    );

    return { content: [{ type: "text" as const, text }] };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text" as const, text: `개표 결과 조회 실패: ${msg}` }], isError: true };
  }
}
