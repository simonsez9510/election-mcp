# Election MCP Server

중앙선거관리위원회 Open API를 [Model Context Protocol](https://modelcontextprotocol.io)로 제공하는 MCP 서버입니다.

후보자, 당선인, 투·개표 결과, 선거공약, 투표소 정보를 AI 에이전트가 직접 조회할 수 있습니다.

## 제공 도구 (6개)

| 도구 | 설명 |
|------|------|
| `get_election_codes` | 선거 코드 목록 — sgId/sgTypecode 확인 시작점 |
| `get_candidates` | 후보자 정보 (정당, 경력, 학력 등) |
| `get_winners` | 당선인 정보 |
| `get_vote_results` | 투·개표 현황 (투표율, 개표 결과) |
| `get_pledges` | 선거공약 |
| `get_polling_stations` | 투표소 정보 (사전/선거일) |

## 설치

```bash
git clone https://github.com/simonsez9510/election-mcp.git
cd election-mcp
npm install
npm run build
```

## API 키 발급

data.go.kr에서 6개 API 각각 활용신청 (자동승인):
- [후보자 정보 (15000908)](https://www.data.go.kr/data/15000908/openapi.do)
- [당선인 정보 (15000864)](https://www.data.go.kr/data/15000864/openapi.do)
- [투·개표 정보 (15000900)](https://www.data.go.kr/data/15000900/openapi.do)
- [코드정보 (15000897)](https://www.data.go.kr/data/15000897/openapi.do)
- [선거공약 정보 (15040587)](https://www.data.go.kr/data/15040587/openapi.do)
- [투표소 정보 (15000836)](https://www.data.go.kr/data/15000836/openapi.do)

data.go.kr은 계정당 **단일 서비스키**를 발급하므로 6개 API 모두 같은 키로 사용 가능합니다.

## Claude Code 설정

`.claude/.mcp.json`에 추가:

```json
{
  "mcpServers": {
    "election": {
      "command": "node",
      "args": ["/path/to/election-mcp/build/index.js"],
      "env": {
        "ELECTION_API_KEY": "발급받은_서비스키"
      }
    }
  }
}
```

## 사용 워크플로우

```
1. get_election_codes로 선거 ID와 종류 확인
2. get_candidates / get_winners / get_vote_results로 데이터 조회
3. 필요시 get_pledges로 후보자별 공약 확인
```

### 선거종류코드 (sgTypecode)

| 코드 | 선거 |
|------|------|
| 1 | 대통령 |
| 2 | 국회의원 |
| 3 | 시도지사 |
| 4 | 구시군장 |
| 5 | 시도의원 |
| 6 | 구시군의원 |
| 7 | 비례대표 시도의원 |
| 8 | 비례대표 구시군의원 |
| 9 | 교육감 |

### 주요 선거 ID

| sgId | 선거 |
|------|------|
| 20220309 | 제20대 대통령선거 |
| 20220601 | 제8회 전국동시지방선거 |
| 20240410 | 제22대 국회의원선거 |

## 실전 예시

### 예시 1: 2022 지방선거 서울 종로구 후보자

```
get_candidates({
  sgId: "20220601",
  sgTypecode: "4",
  sdName: "서울특별시",
  sggName: "종로구"
})
```

### 예시 2: 2022 대선 전국 투·개표 현황

```
get_vote_results({
  sgId: "20220309",
  sgTypecode: "1"
})
→ 투표율 77.1%
```

### 예시 3: 2022 지방선거 인천 남동구 투표소

```
get_polling_stations({
  sgId: "20220601",
  sdName: "인천광역시",
  wiwName: "남동구"
})
```

## 테스트

```bash
ELECTION_API_KEY=... npm test
```

16개 테스트 항목을 자동 검증합니다.

테스트 하네스(`test/harness.ts`)는 [kosis-mcp](https://github.com/simonsez9510/kosis-mcp)에서 재사용 가능한 범용 MCP 테스트 프레임워크입니다.

## 라이선스

MIT
