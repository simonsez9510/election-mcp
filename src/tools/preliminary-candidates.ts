/**
 * 예비후보자 정보 조회 (PofelcddInfoInqireService/getPoelpcddRegistSttusInfoInqire)
 *
 * 정식 후보자 등록 전 예비후보자 조회
 * 주의: 후보자등록 개시일 이후에는 조회 불가
 */
import { z } from "zod";
import { ElectionApiClient, formatRows, truncateResponse, errorResult } from "../lib/api-client.js";

export const schema = z.object({
  sgId: z.string().describe("선거ID (예: 20260603 = 2026 지방선거) — 반드시 get_election_codes로 먼저 확인"),
  sgTypecode: z.string().describe("선거종류코드 (1=대통령, 2=국회의원, 3=시도지사, 4=구시군장, 5=시도의원, 6=구시군의원)"),
  sdName: z.string().optional().describe("시도명 (예: 경기도, 인천광역시)"),
  sggName: z.string().optional().describe("선거구명 (예: 안산시, 서구)"),
  pageNo: z.number().default(1).describe("페이지 번호"),
  numOfRows: z.number().default(50).describe("페이지당 건수"),
});

export type Input = z.infer<typeof schema>;

export async function handler(api: ElectionApiClient, args: Input) {
  try {
    const result = await api.call(
      "PofelcddInfoInqireService",
      "getPoelpcddRegistSttusInfoInqire",
      {
        sgId: args.sgId,
        sgTypecode: args.sgTypecode,
        sdName: args.sdName,
        sggName: args.sggName,
        pageNo: args.pageNo,
        numOfRows: args.numOfRows,
      }
    );

    const rows = (result.items || []).map((item) => ({
      이름: item.name,
      한자: item.hanjaName,
      정당: item.jdName,
      성별: item.gender,
      나이: item.age,
      직업: item.job,
      학력: item.edu,
      경력1: item.career1,
      경력2: item.career2,
      시도: item.sdName,
      선거구: item.sggName,
      등록일: item.regdate,
      상태: item.status,
    }));

    const title = `예비후보자 목록 - ${args.sgId} ${args.sggName || ""} (전체 ${result.totalCount || 0}건)`;
    const text = truncateResponse(formatRows(rows as Record<string, unknown>[], title));

    return { content: [{ type: "text" as const, text }] };
  } catch (error) {
    return errorResult("예비후보자 조회", error, "후보자등록 개시일 이후에는 예비후보가 조회되지 않으니 get_candidates를 쓰십시오. 그 전이라면 sdName·sggName을 빼거나 정확한 명칭으로 바꾸고, sgId는 get_election_codes로 확인한 뒤 다시 조회하십시오.");
  }
}
