/**
 * Election MCP 전수 테스트
 *
 * 사용법: ELECTION_API_KEY=... npx tsx test/run.ts
 */
import { McpTestHarness } from "./harness.js";

const API_KEY = process.env.ELECTION_API_KEY || "";
if (!API_KEY) {
  console.error("ELECTION_API_KEY 환경변수를 설정해주세요.");
  process.exit(1);
}

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  PASS  ${message}`);
    passed++;
  } else {
    console.log(`  FAIL  ${message}`);
    failed++;
  }
}

async function main(): Promise<void> {
  const harness = new McpTestHarness("build/index.js", {
    ELECTION_API_KEY: API_KEY,
  });

  try {
    // ── 1. 서버 시작 ──
    console.log("\n[1/9] 서버 시작");
    await harness.start();
    assert(true, "MCP 서버 초기화 성공");

    // ── 2. 도구 목록 ──
    console.log("\n[2/9] 도구 목록 검증");
    const tools = await harness.listTools();
    assert(tools.length === 8, `도구 ${tools.length}개 등록 (기대: 8)`);

    const expected = [
      "get_election_codes",
      "get_candidates",
      "get_preliminary_candidates",
      "get_winners",
      "get_vote_results",
      "get_ballot_results",
      "get_pledges",
      "get_polling_stations",
    ];
    for (const name of expected) {
      assert(
        tools.some((t) => t.name === name),
        `도구 "${name}" 존재`
      );
    }

    const unknownArg = await harness.callTool("get_winners", { sgId: "20220601", sgTypecode: "3", sido: "서울특별시" });
    assert(
      unknownArg.isError && unknownArg.text.includes("알 수 없는 인자: sido") && unknownArg.text.includes("sdName") && !unknownArg.text.startsWith("[NOT_FOUND]"),
      "스키마에 없는 인자는 허용 목록과 함께 거부"
    );

    // ── 3. 선거 코드 조회 ──
    console.log("\n[3/9] get_election_codes 테스트");
    const codes = await harness.callTool("get_election_codes", { numOfRows: 5 });
    assert(!codes.isError, "선거 코드 에러 없음");
    assert(codes.text.includes("대통령선거") || codes.text.includes("국회의원선거"), "선거명 포함");

    // ── 4. 후보자 조회 (2022 지방선거) ──
    console.log("\n[4/9] get_candidates 테스트 (2022 지방선거 구청장)");
    const cands = await harness.callTool("get_candidates", {
      sgId: "20220601",
      sgTypecode: "4",
      sdName: "서울특별시",
      numOfRows: 3,
    });
    assert(!cands.isError, "후보자 조회 에러 없음");
    assert(cands.text.includes("정당") || cands.text.includes("후보"), "후보자 정보 포함");

    // ── 5. 당선인 조회 ──
    console.log("\n[5/9] get_winners 테스트 (2022 지방선거 구청장)");
    const wins = await harness.callTool("get_winners", {
      sgId: "20220601",
      sgTypecode: "4",
      sdName: "인천광역시",
      numOfRows: 3,
    });
    assert(!wins.isError, "당선인 조회 에러 없음");

    // ── 6. 투·개표 조회 (2022 대선) ──
    console.log("\n[6/9] get_vote_results 테스트 (2022 대선)");
    const votes = await harness.callTool("get_vote_results", {
      sgId: "20220309",
      sgTypecode: "1",
      numOfRows: 3,
    });
    assert(!votes.isError, "투·개표 조회 에러 없음");
    assert(votes.text.includes("turnout") || votes.text.includes("합계"), "투·개표 데이터 포함");

    // ── 7. 개표 결과 조회 (2022 지방선거 안산시장) ──
    console.log("\n[7/8] get_ballot_results 테스트 (2022 안산시장)");
    const ballot = await harness.callTool("get_ballot_results", {
      sgId: "20220601",
      sgTypecode: "4",
      sdName: "경기도",
      sggName: "안산시",
      numOfRows: 3,
    });
    assert(!ballot.isError, "개표 결과 조회 에러 없음");
    assert(ballot.text.includes("이민근") || ballot.text.includes("제종길"), "안산시장 후보 이름 포함");
    assert(ballot.text.includes("119776") || ballot.text.includes("119,776"), "득표수 포함");

    // ── 8. 개표 결과 조회 (2022 대선) ──
    console.log("\n[8/9] get_ballot_results 테스트 (2022 대선)");
    const ballotPres = await harness.callTool("get_ballot_results", {
      sgId: "20220309",
      sgTypecode: "1",
      numOfRows: 2,
    });
    assert(!ballotPres.isError, "대선 개표 결과 에러 없음");
    assert(ballotPres.text.includes("윤석열") || ballotPres.text.includes("이재명"), "대선 후보 이름 포함");

    // ── 9. 투표소 조회 ──
    console.log("\n[9/9] get_polling_stations 테스트");
    const stations = await harness.callTool("get_polling_stations", {
      sgId: "20220601",
      sdName: "인천광역시",
      wiwName: "남동구",
      numOfRows: 3,
    });
    assert(!stations.isError, "투표소 조회 에러 없음");

    // ── 10. 체인: 당선인 → 공약 ──
    console.log("\n[10] 당선인 출력의 후보자ID로 get_pledges까지 이어진다");
    const props = new Map(tools.map((t) => [t.name, new Set(Object.keys((t.inputSchema as { properties?: object })?.properties ?? {}))]));
    const strayArgs = (text: string): string[] => {
      const bad: string[] = [];
      for (const m of text.matchAll(/\b([a-z][A-Za-z_]*)\(([^)]*)\)/g)) {
        const allowed = props.get(m[1]);
        if (!allowed) continue;
        for (const a of m[2].replace(/"[^"]*"/g, '""').matchAll(/\b([A-Za-z_]+)\s*=/g)) {
          if (!allowed.has(a[1])) bad.push(`${m[1]}.${a[1]}`);
        }
      }
      return bad;
    };
    const seoulWin = await harness.callTool("get_winners", { sgId: "20220601", sgTypecode: "4", sdName: "서울특별시", numOfRows: 1 });
    const idMatch = seoulWin.text.match(/후보자ID\*\*: (\d+)/);
    assert(idMatch !== null, "당선인 출력에 후보자ID");
    const hint = seoulWin.text.match(/get_pledges\(([^)]*)\)/);
    assert(hint !== null && hint[1].includes(`cnddtId="${idMatch?.[1]}"`), "get_pledges 안내에 첫 후보자ID");
    assert(hint !== null && hint[1].includes('sgId="20220601"') && hint[1].includes('sgTypecode="4"'), "get_pledges 안내에 조회한 sgId·sgTypecode");
    const hinted = Object.fromEntries([...(hint?.[1] ?? "").matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
    assert(strayArgs(seoulWin.text).length === 0, `안내 인자 ⊆ 스키마 (${strayArgs(seoulWin.text).join(",")})`);
    const pledges = await harness.callTool("get_pledges", hinted);
    assert(!pledges.isError, "안내대로 부른 공약 조회 성공");
    const candOut = await harness.callTool("get_candidates", { sgId: "20220601", sgTypecode: "4", sdName: "서울특별시", numOfRows: 1 });
    assert(/후보자ID\*\*: \d+/.test(candOut.text), "후보자 출력에도 후보자ID");
    assert(/get_pledges\(sgId="20220601", sgTypecode="4", cnddtId="\d+"\)/.test(candOut.text), "후보자 출력에도 get_pledges 안내");

    // ── 11. 0건은 [NOT_FOUND] ──
    console.log("\n[11] 0건은 [NOT_FOUND]와 재시도 안내");
    const noCand = await harness.callTool("get_candidates", { sgId: "20220601", sgTypecode: "4", sdName: "없는도" });
    assert(noCand.isError && noCand.text.startsWith("[NOT_FOUND]"), "후보자 0건 [NOT_FOUND]");
    assert(noCand.text.includes("단정"), "추측 금지 경고");
    const candProps = props.get("get_candidates") ?? new Set<string>();
    const mentioned = [...noCand.text.matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)].map((m) => m[0]).filter((w) => w !== "NOT_FOUND");
    const unknown = mentioned.filter((w) => !candProps.has(w) && !props.has(w));
    assert(mentioned.length > 0 && unknown.length === 0, `재시도 안내의 영문 식별자 ⊆ get_candidates 인자·도구명 (${unknown.join(",")})`);
    const noPledge = await harness.callTool("get_pledges", { sgId: "20220601", sgTypecode: "4", cnddtId: "1" });
    assert(noPledge.isError && noPledge.text.startsWith("[NOT_FOUND]"), "공약 0건 [NOT_FOUND]");
    assert(noPledge.text.includes("공약 자료가 없는"), "공약 자료 부재 가능성 안내");

    console.log("\n[12] 데이터 없음이 아닌 오류는 [NOT_FOUND]가 아니다");
    const badKey = new McpTestHarness("build/index.js", { ELECTION_API_KEY: "invalid-key" });
    let authErr = { text: "", isError: false };
    try {
      await badKey.start();
      authErr = await badKey.callTool("get_candidates", { sgId: "20220601", sgTypecode: "4" });
    } finally {
      await badKey.stop();
    }
    assert(authErr.isError && authErr.text.startsWith("후보자 조회 실패:"), `잘못된 키는 일반 오류 (${authErr.text.slice(0, 80)})`);

    // ── 결과 요약 ──
    console.log("\n" + "=".repeat(50));
    console.log(`결과: ${passed} PASS / ${failed} FAIL (총 ${passed + failed}건)`);
    console.log("=".repeat(50));

    if (failed > 0) process.exitCode = 1;
  } catch (err) {
    console.error("\n테스트 실행 실패:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await harness.stop();
  }
}

main();
