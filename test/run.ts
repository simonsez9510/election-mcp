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
