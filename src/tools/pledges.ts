/**
 * 선거공약 정보 조회 (ElecPrmsInfoInqireService/getCnddtElecPrmsInfoInqire)
 *
 * 후보자별 공약 조회 — cnddtId(후보자ID)가 필수
 */
import { z } from "zod";
import { ElectionApiClient, formatRows, truncateResponse } from "../lib/api-client.js";

export const schema = z.object({
  sgId: z.string().describe("선거ID (예: 20220601)"),
  sgTypecode: z.string().describe("선거종류코드"),
  cnddtId: z.string().describe("후보자ID (huboid) — 후보자 정보 API에서 확인"),
  pageNo: z.number().default(1).describe("페이지 번호"),
  numOfRows: z.number().default(50).describe("페이지당 건수"),
});

export type Input = z.infer<typeof schema>;

export async function handler(api: ElectionApiClient, args: Input) {
  try {
    const result = await api.call("ElecPrmsInfoInqireService", "getCnddtElecPrmsInfoInqire", {
      sgId: args.sgId,
      sgTypecode: args.sgTypecode,
      cnddtId: args.cnddtId,
      pageNo: args.pageNo,
      numOfRows: args.numOfRows,
    });

    const title = `선거공약 - 후보자ID ${args.cnddtId} (전체 ${result.totalCount || 0}건)`;
    const text = truncateResponse(
      formatRows((result.items || []) as Record<string, unknown>[], title)
    );

    return { content: [{ type: "text" as const, text }] };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text" as const, text: `선거공약 조회 실패: ${msg}` }], isError: true };
  }
}
