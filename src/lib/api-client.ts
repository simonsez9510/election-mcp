/**
 * 중앙선거관리위원회 Open API 클라이언트
 *
 * Base URL: http://apis.data.go.kr/9760000/
 * 인증: serviceKey 쿼리 파라미터 (단일 키로 6개 API 모두 사용)
 * 응답: {response:{header:{resultCode,resultMsg},body:{items:{item:[...]},numOfRows,pageNo,totalCount}}}
 */

const BASE_URL = "http://apis.data.go.kr/9760000";

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

// @allow INFO-03(데이터 없음)만 [NOT_FOUND]로 바꾼다. 인증·서버 오류는 원래 메시지 그대로 둔다.
export function errorResult(label: string, error: unknown, retry: string) {
  const msg = error instanceof Error ? error.message : String(error);
  const text = error instanceof NotFoundError
    ? `[NOT_FOUND] ${label} 0건. 자료가 없다고 단정하거나 기억으로 답을 만들지 말 것. 다음 시도: ${retry}`
    : `${label} 실패: ${msg}`;
  return { content: [{ type: "text" as const, text }], isError: true };
}

export function pledgeHint(sgId: string, sgTypecode: string, rows: { 후보자ID?: unknown }[]): string {
  const first = rows.find((r) => r.후보자ID)?.후보자ID;
  if (!first) return "";
  return `\n\n다음: get_pledges(sgId="${sgId}", sgTypecode="${sgTypecode}", cnddtId="${first}")로 공약을 조회할 수 있다. 공약을 등록한 후보만 나오고, 없으면 [NOT_FOUND]다(첫 후보 기준 — 다른 후보는 그 후보자ID로 바꿔 호출).`;
}
const MAX_RETRIES = 3;
const TIMEOUT_MS = 30000;
const MAX_RESPONSE_LENGTH = 50000;

export interface ApiResponse {
  header?: {
    resultCode?: string;
    resultMsg?: string;
  };
  items?: Record<string, unknown>[];
  totalCount?: number;
  numOfRows?: number;
  pageNo?: number;
}

export class ElectionApiClient {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  /**
   * 선관위 API 범용 호출
   */
  async call(
    service: string,
    method: string,
    params: Record<string, string | number | undefined> = {}
  ): Promise<ApiResponse> {
    const url = new URL(`${BASE_URL}/${service}/${method}`);
    url.searchParams.set("serviceKey", this.apiKey);
    url.searchParams.set("resultType", "json");
    url.searchParams.set("pageNo", String(params.pageNo || 1));
    url.searchParams.set("numOfRows", String(params.numOfRows || 50));

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && !["pageNo", "numOfRows"].includes(key)) {
        url.searchParams.set(key, String(value));
      }
    }

    const data = await this.fetchWithRetry(url.toString());
    return this.parseResponse(data);
  }

  private async fetchWithRetry(url: string, retries = MAX_RETRIES): Promise<unknown> {
    let lastError: Error | null = null;

    for (let i = 0; i < retries; i++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

        const response = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const text = await response.text();

        if (text.trim().startsWith("<!") || text.trim().startsWith("<html")) {
          throw new Error("API가 HTML 에러 페이지를 반환했습니다. 인증키 또는 엔드포인트를 확인하세요.");
        }

        try {
          return JSON.parse(text);
        } catch {
          return { raw: text };
        }
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (i < retries - 1) {
          await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
        }
      }
    }

    throw lastError || new Error("API 호출 실패");
  }

  /**
   * 선관위 응답 파싱
   * 표준 포맷: {response:{header,body:{items,numOfRows,pageNo,totalCount}}}
   */
  private parseResponse(data: unknown): ApiResponse {
    if (!data || typeof data !== "object") return {};

    const obj = data as Record<string, unknown>;

    // 표준 응답 구조
    if (obj.response && typeof obj.response === "object") {
      const resp = obj.response as Record<string, unknown>;
      const header = resp.header as { resultCode?: string; resultMsg?: string };
      const body = resp.body as Record<string, unknown> | undefined;

      // 에러 응답 확인
      if (header?.resultCode === "INFO-03") {
        throw new NotFoundError(String(header.resultMsg ?? "데이터 없음"));
      }
      if (header?.resultCode && header.resultCode !== "INFO-00" && header.resultCode !== "00") {
        throw new Error(`API 에러 [${header.resultCode}]: ${header.resultMsg}`);
      }

      if (!body) return { header };

      // items 추출 (item 배열이거나 단일 객체일 수 있음)
      let items: Record<string, unknown>[] = [];
      if (body.items && typeof body.items === "object") {
        const itemsObj = body.items as { item?: unknown };
        if (Array.isArray(itemsObj.item)) {
          items = itemsObj.item as Record<string, unknown>[];
        } else if (itemsObj.item) {
          items = [itemsObj.item as Record<string, unknown>];
        }
      }

      return {
        header,
        items,
        totalCount: body.totalCount as number | undefined,
        numOfRows: body.numOfRows as number | undefined,
        pageNo: body.pageNo as number | undefined,
      };
    }

    return {};
  }
}

export function truncateResponse(text: string): string {
  if (text.length <= MAX_RESPONSE_LENGTH) return text;
  return text.slice(0, MAX_RESPONSE_LENGTH) + "\n\n... (결과가 50KB를 초과하여 잘렸습니다)";
}

export function formatRows(rows: Record<string, unknown>[], title: string): string {
  if (!rows || rows.length === 0) {
    return `[${title}] 조회 결과가 없습니다.`;
  }

  const lines: string[] = [`## ${title} (${rows.length}건)`];
  for (const row of rows) {
    lines.push("---");
    for (const [key, value] of Object.entries(row)) {
      if (value !== null && value !== undefined && value !== "" && value !== "num") {
        lines.push(`- **${key}**: ${value}`);
      }
    }
  }
  return lines.join("\n");
}
