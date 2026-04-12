/**
 * 투·개표 정보 조회 (VoteXmntckInfoInqireService2/getVoteSttusInfoInqire)
 */
import { z } from "zod";
import { ElectionApiClient, formatRows, truncateResponse } from "../lib/api-client.js";

export const schema = z.object({
  sgId: z.string().describe("선거ID (예: 20220601)"),
  sgTypecode: z.string().describe("선거종류코드"),
  sdName: z.string().optional().describe("시도명"),
  wiwName: z.string().optional().describe("구시군명"),
  pageNo: z.number().default(1).describe("페이지 번호"),
  numOfRows: z.number().default(50).describe("페이지당 건수"),
});

export type Input = z.infer<typeof schema>;

export async function handler(api: ElectionApiClient, args: Input) {
  try {
    const result = await api.call("VoteXmntckInfoInqireService2", "getVoteSttusInfoInqire", {
      sgId: args.sgId,
      sgTypecode: args.sgTypecode,
      sdName: args.sdName,
      wiwName: args.wiwName,
      pageNo: args.pageNo,
      numOfRows: args.numOfRows,
    });

    const title = `투·개표 현황 - ${args.sgId} (전체 ${result.totalCount || 0}건)`;
    const text = truncateResponse(
      formatRows((result.items || []) as Record<string, unknown>[], title)
    );

    return { content: [{ type: "text" as const, text }] };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text" as const, text: `투·개표 조회 실패: ${msg}` }], isError: true };
  }
}
