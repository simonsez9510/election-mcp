/**
 * 선거 코드정보 조회 (CommonCodeService/getCommonSgCodeList)
 *
 * 선거ID, 선거종류코드, 선거명, 선거일자 조회
 * 가장 기본 도구 — 다른 도구에서 sgId, sgTypecode 파라미터를 얻기 위해 먼저 호출
 */
import { z } from "zod";
import { ElectionApiClient, formatRows, truncateResponse } from "../lib/api-client.js";

export const schema = z.object({
  pageNo: z.number().default(1).describe("페이지 번호"),
  numOfRows: z.number().default(50).describe("페이지당 건수"),
});

export type Input = z.infer<typeof schema>;

export async function handler(api: ElectionApiClient, args: Input) {
  try {
    const result = await api.call("CommonCodeService", "getCommonSgCodeList", {
      pageNo: args.pageNo,
      numOfRows: args.numOfRows,
    });

    const rows = (result.items || []).map((item) => ({
      선거ID: item.sgId,
      선거명: item.sgName,
      선거종류코드: item.sgTypecode,
      선거일자: item.sgVotedate,
    }));

    const title = `선거 코드 목록 (전체 ${result.totalCount || 0}건)`;
    const text = truncateResponse(formatRows(rows as Record<string, unknown>[], title));

    return { content: [{ type: "text" as const, text }] };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text" as const, text: `선거 코드 조회 실패: ${msg}` }], isError: true };
  }
}
