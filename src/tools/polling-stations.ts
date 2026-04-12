/**
 * 투표소 정보 조회 (PolplcInfoInqireService2/getPrePolplcOtlnmapTrnsportInfoInqire)
 *
 * 사전투표소 + 선거일 투표소 정보
 */
import { z } from "zod";
import { ElectionApiClient, formatRows, truncateResponse } from "../lib/api-client.js";

export const schema = z.object({
  sgId: z.string().describe("선거ID (예: 20220601)"),
  sdName: z.string().describe("시도명 (예: 서울특별시, 인천광역시) — 필수"),
  wiwName: z.string().optional().describe("구시군명 (예: 남동구)"),
  pageNo: z.number().default(1).describe("페이지 번호"),
  numOfRows: z.number().default(50).describe("페이지당 건수"),
});

export type Input = z.infer<typeof schema>;

export async function handler(api: ElectionApiClient, args: Input) {
  try {
    const result = await api.call(
      "PolplcInfoInqireService2",
      "getPrePolplcOtlnmapTrnsportInfoInqire",
      {
        sgId: args.sgId,
        sdName: args.sdName,
        wiwName: args.wiwName,
        pageNo: args.pageNo,
        numOfRows: args.numOfRows,
      }
    );

    const title = `투표소 - ${args.sdName}${args.wiwName ? " " + args.wiwName : ""} (전체 ${result.totalCount || 0}건)`;
    const text = truncateResponse(
      formatRows((result.items || []) as Record<string, unknown>[], title)
    );

    return { content: [{ type: "text" as const, text }] };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text" as const, text: `투표소 조회 실패: ${msg}` }], isError: true };
  }
}
