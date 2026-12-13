/**
 * 후보자 정보 조회 (PofelcddInfoInqireService/getPofelcddRegistSttusInfoInqire)
 *
 * 선거ID와 선거종류코드로 후보자 목록 조회
 * 응답: 기호, 정당, 이름, 생년월일, 학력, 경력 등
 */
import { z } from "zod";
import { ElectionApiClient, formatRows, truncateResponse, errorResult, pledgeHint } from "../lib/api-client.js";

export const schema = z.object({
  sgId: z.string().describe("선거ID (예: 20220601 = 2022 지방선거, 20240410 = 22대 총선)"),
  sgTypecode: z.string().describe("선거종류코드 (1=대통령, 2=국회의원, 3=시도지사, 4=구시군장, 5=시도의원, 6=구시군의원, 7=비례대표시도의원, 8=비례대표구시군의원, 9=교육감)"),
  sdName: z.string().optional().describe("시도명 (예: 서울특별시, 인천광역시)"),
  sggName: z.string().optional().describe("선거구명 (예: 종로구)"),
  pageNo: z.number().default(1).describe("페이지 번호"),
  numOfRows: z.number().default(50).describe("페이지당 건수"),
});

export type Input = z.infer<typeof schema>;

export async function handler(api: ElectionApiClient, args: Input) {
  try {
    const result = await api.call(
      "PofelcddInfoInqireService",
      "getPofelcddRegistSttusInfoInqire",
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
      기호: item.giho,
      정당: item.jdName,
      이름: item.name,
      후보자ID: item.huboid,
      성별: item.gender,
      생년월일: item.birthday,
      나이: item.age,
      직업: item.job,
      학력: item.edu,
      경력1: item.career1,
      경력2: item.career2,
      시도: item.sdName,
      선거구: item.sggName,
      상태: item.status,
    }));

    const title = `후보자 목록 - ${args.sgId} (전체 ${result.totalCount || 0}건)`;
    const text = truncateResponse(formatRows(rows as Record<string, unknown>[], title)) + pledgeHint(args.sgId, args.sgTypecode, rows);

    return { content: [{ type: "text" as const, text }] };
  } catch (error) {
    return errorResult("후보자 조회", error, "sdName·sggName을 빼거나 정확한 명칭(예: 서울특별시)으로 바꾸고, sgId는 get_election_codes로 확인한 뒤 다시 조회하십시오.");
  }
}
