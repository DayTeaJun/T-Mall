import { defineConfig } from "@playwright/test";
import dotenv from "dotenv";

dotenv.config({ path: ".env.test" });

// 사용법
// 1) 운영 빌드로 테스트 (권장 — dev 모드는 핫 리로드로 Server Action ID가
//    꼬일 수 있음, TROUBLESHOOTING.md 참고)
//    npm run build
//    npm run start -- -p 3102   (baseURL과 포트가 일치해야 함)
//    npm run test:e2e
// 2) Playwright는 Node 20+가 필요함(이 프로젝트 기본은 18) — "test:e2e"
//    스크립트가 PATH에 Node 20 경로를 임시로 끼워넣어서 실행해줌.
//    Node 자체를 20으로 올리기로 하면 .nvmrc(20.19.2)가 이미 있음.
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  reporter: "html",
  use: {
    baseURL: "http://localhost:3102",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
