## ⚡ 성능 개선

### 페이지 하나 로드에 중복되던 세션 조회

로그인 상태에서 페이지 하나(루트+마이페이지 레이아웃)를 로드할 때, 미들웨어와 레이아웃이 각자 독립적으로 세션을 확인해서 **Supabase 왕복이 5회** 발생하고 있었습니다.

- **미들웨어 쪽 2회**: `auth.getUser()` + `user_table` select. 라우트 가드를 위해 꼭 필요한 조회.
- **레이아웃 쪽 3회**: 당시의 `getServerSession()`이 내부에서 `auth.getUser()` → `user_table`의 `last_login_at` update → `user_table` select까지 세 번을 했음. 이건 `app/layout.tsx`와 `mypage/layout.tsx`가 같은 요청 안에서 각자 또 호출하던 걸 React `cache()`로 감싸서 "레이아웃이 몇 개든 1세트(3회)만 실행"되도록 먼저 막아둔 상태였음 — `cache()` 자체가 왕복 횟수를 줄인 건 아니고, 더 늘어나지 않게 상한선을 고정해준 선행 조치였음.

진짜로 5회 → 2회를 만든 건, 미들웨어가 이미 확인해둔 세션 정보를 요청 헤더(`x-user-session`)에 실어 레이아웃으로 그대로 넘기는 방식으로 바꿔서, 레이아웃 쪽의 저 3회(및 그 안에 끼어있던 `last_login_at` update — 이건 로그인 시점에 한 번만 하도록 `signInUser`로 옮김)를 통째로 없앤 것입니다. 레이아웃은 이제 조회 없이 헤더만 읽습니다. 이 수정 이후 로그인 상태로 페이지 하나를 로드할 때 Supabase 왕복이 **5회 → 2회(미들웨어만)**로 줄어든 것을 실측으로 확인했습니다.

(별개로, 상품 상세 페이지는 `page.tsx`/`CommentsSection.tsx`/`ProductInquiry.tsx`가 각자 `getSession()`을 부르고 있어서 `getCachedUserId()`로 통합했습니다 — 이건 같은 날 작업했지만 위 5→2 측정과는 다른 페이지의 별개 최적화입니다.)

<br>

# 🧩 트러블슈팅

기능 구현보다 원인을 추적하고 고치는 과정에서 더 많이 배웠던 사례들입니다.

### Supabase 무료플랜 대역폭 초과

운영 20일 만에 무료플랜 대역폭 한도를 넘겼습니다. 원인을 추적해보니 상품 이미지를 압축 없이 원본 그대로 Storage에 올리고, Next.js Image 최적화도 `unoptimized`로 우회하고 있었던 것이 원인이었습니다. 업로드 시점에 canvas로 압축하는 공통 함수로 모든 업로드 경로(상품/프로필/리뷰/문의)를 통합하고, 이미 올라가 있던 기존 이미지 113개도 재압축 마이그레이션 스크립트로 일괄 처리해 약 325MB를 절감했습니다.

### OS별 경로 대소문자 차이로 인한 배포 실패

로컬(Windows)에서는 빌드가 되는데 Vercel(Linux) 배포에서만 "Module not found"가 발생했습니다. 원인은 실제 폴더명(`productCard`)과 import 경로(`ProductCard`)의 대소문자가 어긋나 있던 것 — Windows는 파일시스템이 대소문자를 구분하지 않아 로컬에서는 문제가 감춰져 있었고, 대소문자를 구분하는 Linux 빌드에서만 드러난 경우였습니다.

### Full-bleed 레이아웃이 유발한 가로 스크롤과 2차 버그

홈 화면 일부 섹션에 화면 끝까지 배경을 채우는 full-bleed 기법(`-mx-[50vw]` + `w-screen`)을 적용한 뒤 페이지 전체에 가로 스크롤이 생겼습니다. `100vw`가 스크롤바 폭까지 포함해 계산되는 게 원인이라 `html`에 `overflow-x: hidden`을 걸었는데, 처음엔 `body`에도 같이 걸었다가 **고정 헤더(`position: fixed`)가 스크롤에 끌려가는 새로운 버그**가 발생했습니다. `body`에 `overflow`가 걸리면 일부 브라우저에서 `fixed` 자식의 기준점이 뷰포트가 아니라 `body`로 바뀌는 문제였고, `html`에만 걸어 해결했습니다 — 증상 하나를 고치려던 수정이 다른 증상을 유발해서, 두 번째 원인까지 더 들어가 확인해야 했던 경우입니다.

### 수동으로 만든 무한루프 캐러셀의 한계

홈의 상품 캐러셀들을 양 끝에 카드를 복제해두고 경계를 넘으면 애니메이션 없이 되돌리는 방식으로 직접 구현했습니다. 정상 동작했지만, 복제본에서 실제 카드로 전환되는 순간 카드 크기가 깜빡이는 미세한 타이밍 버그가 있었습니다. 이 버그를 고친 뒤, 드래그 스와이프 지원이 필요해지면서 직접 구현을 계속 확장하는 대신 `embla-carousel-react`로 교체했습니다 — 핵심 로직을 직접 만들어보고 이해한 뒤, 터치 physics·리사이즈 대응처럼 혼자 재현하기엔 비효율적인 영역은 전문 라이브러리로 넘기는 판단을 한 경우입니다.

### Next.js/React 치명적 CVE 대응

의존성 설치 중 보안 업데이트 안내를 보고 조사한 결과, 당시 사용 중인 Next.js/React 버전에 RCE(원격 코드 실행)로 이어질 수 있는 치명적 CVE가 있다는 걸 확인했습니다. 패치된 정확한 버전으로 고정해 업그레이드하고, 재스캔으로 해결을 확인했습니다.

### router.refresh() 제거했다가 되돌린 이유

로그인 성능을 개선하면서 `router.push(destination)` 뒤에 붙어있던 `router.refresh()`가 중복 네트워크 왕복을 만든다고 판단해 제거했습니다. Next.js 15는 동적 라우트를 기본적으로 클라이언트 캐시하지 않는다는 점(`staleTimes.dynamic` 기본값 0초)을 근거로 들었고, 실제로 dev 서버에서 로그인 직후 헤더가 정상적으로 "로그아웃" 상태로 바뀌는 것까지 여러 번 재현 테스트로 확인했습니다. 그런데 "리프레시가 있어야 로그인/로그아웃 표시가 바뀌었다"는 실사용 경험과 정면으로 배치됐고, 다시 검증해보니 원인은 따로 있었습니다 — 홈을 먼저 둘러본 뒤 로그인하는 시나리오에서는 `/`가 로그인 전 상태로 이미 prefetch 캐시에 들어가 있어서, `push()`가 그 캐시를 그대로 재사용해버렸습니다(네트워크 탭에서 15ms라는 비정상적으로 빠른 응답으로 확인). 처음 테스트가 "로그인 페이지로 바로 진입"하는 경로만 재현했던 게 반례를 놓친 원인이었고, `refresh()`를 다시 추가해 해결했습니다.

### 미들웨어의 관리자 전용 체크가 레벨2(판매자)를 걸러내지 못하던 문제

판매자(레벨2) 계정에 헤더 진입 링크를 추가하다가, 고객 관리처럼 관리자 전용이어야 할 페이지를 어떻게 막고 있는지 다시 보게 됐습니다. 미들웨어에 `level !== 3`일 때 `/admin`으로 시작하는 경로를 막는 체크가 따로 있었는데, 실제 관리자 페이지는 전부 `/manage/*` 아래에 있고 `/admin` 경로를 쓰는 페이지는 하나도 없어서, 이 체크 자체가 어떤 요청에도 걸리지 않는 죽은 코드였습니다. 레벨 0/1(비로그인·일반 유저)은 별도의 "레벨2 미만이면 `/manage` 전체 차단" 체크 덕분에 원래부터 안전했지만, 그 체크는 "레벨2 이상이면 통과"라서 **레벨2(판매자)가 레벨3 전용 페이지(`/manage/user`, 고객 관리)까지 들어갈 수 있는 경우만 그대로 뚫려있었습니다.** `adminRoutes`를 실제 관리자 전용 경로(`/manage/user`)로 바꿔서 해결했고, 판매자/관리자 두 계정으로 각각 라이브 테스트해 의도대로 막히고 열리는지 확인했습니다.

### 채팅 더보기 스크롤 위치 보정 공식 오류

채팅 메시지 목록에 "더보기"로 과거 메시지를 불러올 때, 불러오기 직전의 `scrollHeight`만 저장해뒀다가 `새 scrollHeight - 저장값`으로 스크롤 위치를 보정하도록 구현했습니다. 자동화 테스트로는 정상 동작하는 것처럼 보였는데, 이 공식은 클릭 시점의 `scrollTop`이 정확히 0일 때만 맞는 계산이었습니다 — 더보기 버튼이 목록 맨 위에 있어서 실사용자는 거의 항상 스크롤을 맨 위까지 올린 뒤 누르기 때문에 우연히 들어맞았을 뿐, 실제로는 "클릭 시점 위치"를 공식에 전혀 반영하지 않고 있었습니다. `scrollTop`도 같이 저장해 `저장해둔 scrollTop + 새로 추가된 높이`로 공식을 수정했고, 클릭 시점 스크롤 위치를 일부러 바닥 쪽으로 둔 테스트로 수정 전/후 공식이 실측값과 각각 어떻게 어긋나고 맞아떨어지는지 직접 비교해 검증했습니다.

### 소프트 삭제가 자기 자신의 RLS 정책에 막히던 문제

상품 소프트 삭제(`deleted: true`로 UPDATE)가 판매자 계정에서 "new row violates row-level security policy" 에러로 실패했습니다. 처음엔 삭제된 상품을 가리는 RESTRICTIVE 정책("Only show non-deleted products")이 `UPDATE`에도 걸려있어서라고 추측했는데, `pg_policies`로 직접 확인해보니 그 정책은 `cmd: SELECT`로만 걸려있었고 `UPDATE` 쪽 정책(소유자 또는 관리자 허용)은 문제가 없었습니다. 실제 원인은 PostgREST가 `.update()` 호출 시 기본적으로 수정된 행을 `RETURNING`으로 돌려주려 하는데, 그 반환값은 UPDATE 정책이 아니라 SELECT 정책으로 다시 검사된다는 점이었습니다 — 방금 `deleted = true`로 바뀐 행은 "삭제 안 된 것만 보여주는" SELECT 정책을 통과하지 못해서, UPDATE 자체는 성공했어도 반환 단계에서 에러가 났습니다. 정책을 건드리는 대신, 이 프로젝트가 쓰던 기존 패턴(소유자 검증을 자체적으로 하는 `SECURITY DEFINER` RPC로 쓰기 작업을 옮기는 것)을 그대로 따라 해결했습니다 — RPC 내부에서는 RLS 자체가 우회되니 반환값 검사도 일어나지 않습니다.

### 관리자도 상품 목록에서 전체가 아닌 본인 등록분만 보이던 문제

판매자 기능을 추가하면서 상품 목록(`getMyProducts`)에 레벨 체크를 넣다가, 화면에 찍히는 등록자 닉네임이 실제로는 상품을 등록한 사람이 아니라 **지금 로그인해서 보고 있는 사람**(`user?.email`)으로 표시되고 있던 걸 발견했습니다. 원래는 누구나 자기 상품만 봤으니 우연히 둘이 항상 같아서 티가 안 났던 겁니다. 등록자 정보를 제대로 보여주려면 `products.user_id`로 `user_table`(의 공개용 뷰 `public_profiles`)을 조인해야 했는데, `products`엔 `user_table`로 가는 외래키(FK)가 아예 없었습니다 — `auth.users`로 가는 FK만 있었고, 이건 Supabase가 타입 생성 시 `public` 스키마만 보기 때문에 기존 타입 파일에도 안 잡혀서 처음엔 "FK가 전혀 없다"고 착각했습니다. `user_table`로 가는 FK를 추가로 걸어 해결했는데, 그 직후엔 `favorites` 테이블을 거치는 간접 경로와 겹쳐서 "관계가 모호하다"는 PostgREST 에러가 또 났고, select 구문에 FK 이름을 명시(`public_profiles!products_user_id_user_table_fkey(...)`)해서 해결했습니다.

### 판매자용 주문 범위를 넓히다가 만난 RLS 순환 참조와 숨어있던 버그들

주문 관리(`orderList`) 페이지는 원래 `user?.level !== 3`이면 아예 "관리자만 접근 가능한 페이지입니다"로 막는 하드 블록이라, 판매자는 부분적으로라도 볼 수 있는 게 아니라 **전혀 못 들어가고** 있었습니다. 레벨 체크를 레벨2 이상으로 풀어주려다가, 기존 `getOrders`에 이미 있던 "관리자 아니면 본인 주문만"(`orders.user_id`) 분기를 그대로 재사용하면 안 된다는 걸 알았습니다 — 그 조건은 "주문을 한 사람(구매자) 기준"이라, 판매자에게 그대로 적용하면 "판매자 본인이 과거에 구매자로서 산 내역"이 나오게 되어 완전히 다른 의미가 됩니다. 그래서 "주문에 포함된 상품의 등록자가 나인지"(`order_items.products.user_id`)를 보는 판매자 전용 분기를 코드에 새로 분리했고, 코드 수정만으로는 안 됐습니다 — 실제 판매자 세션으로 재현해보니 쿼리 로직은 맞는데 DB 쪽에서 RLS가 가로막고 있었고, 거기서부터 아래 RLS 작업으로 이어졌습니다.

주문 관리(`orderList`) 페이지를 판매자에게도 열어주면서, `orders`/`order_items`의 SELECT 정책에 "주문에 내가 등록한 상품이 포함되어 있으면 허용"이라는 조건을 추가했습니다. 그런데 `orders` 정책이 `order_items`를 들여다보고, `order_items` 정책도 `orders`를 들여다보는 구조가 되면서 `infinite recursion detected in policy` 에러가 났습니다 — 수정 전엔 `order_items → orders`로만 한 방향이던 참조가, `orders` 쪽에도 `order_items`를 보는 조건을 추가하면서 양방향이 되어버린 게 원인이었습니다. `is_admin()`과 같은 방식으로, "이 주문에 내 상품이 있나?"를 체크하는 부분만 `SECURITY DEFINER` 함수(`order_contains_my_product`)로 분리해서, `orders` 정책이 RLS 걸린 `order_items`를 직접 참조하지 않고 함수 호출 결과만 받도록 끊어서 해결했습니다.

재귀를 해결한 뒤에도 한 가지 더 있었습니다 — `order_items` 정책의 "부모 주문이 보이면 허용" 조건에 똑같이 `order_contains_my_product`를 넣었더니, "주문 자체가 보인다"는 게 **그 주문 안의 다른 판매자 아이템까지 전부 보여주는** 결과로 이어졌습니다. 실제로 테스트 주문(내 상품 1개 + 다른 판매자 상품 1개)으로 확인해보니 두 아이템이 다 보였습니다. "주문이 보이는지"(있다/없다)와 "이 아이템이 보이는지"(각 행 단위)는 분리된 질문이라, 부모 주문 조건에서는 다시 `is_admin()`/본인 구매만 남기고, 판매자 전용 아이템 필터링은 `products.user_id = auth.uid()` 조건 하나로만 처리하도록 분리해서 해결했습니다.

마지막으로, 주문 목록에 구매자 이름이 안 뜨는 걸 보고 원인을 찾다가 **이번에 만든 버그가 아니라 원래부터 있던 버그**를 발견했습니다. `user_table`의 SELECT 정책이 `id = auth.uid()`뿐이라 관리자 예외가 전혀 없었고, 그래서 관리자도 본인이 구매자가 아닌 주문을 보면 구매자 이름/이메일이 항상 비어있었습니다(기존 실제 주문으로 재확인함). 처음엔 제 테스트 데이터 세팅 문제로 착각했는데, 관리자 계정이 아닌 실제 다른 구매자의 주문으로 다시 확인해보고서야 원래부터 있던 문제라는 걸 알았습니다. `user_table`에도 같은 방식(`SECURITY DEFINER` 함수, 본인 또는 관리자 또는 "이 사람이 주문한 것 중에 내 상품이 있는 판매자")으로 조건을 추가해 해결했습니다.

### 정적 캐시 페이지의 로그인 정보 노출(이론상 우려) — 재검증 결과 실제로는 재현되지 않음

`/products/[id]`는 `generateStaticParams`로 정적 생성(SSG)되는 유일한 라우트였는데, 당시엔 루트 레이아웃이 쿠키로 계산하는 로그인 정보(`getServerSession()`)까지 같은 트리로 캐시되어 캐시가 만들어진 시점의 유저가 이후 방문자에게도 노출될 수 있다고 판단했습니다. 처음엔 `AuthProvider`가 마운트 시 실제 브라우저 세션(`getSession()`)과 서버가 준 값을 비교해서 다르면 다시 불러오도록 고쳤고, 이어서 "그 수정은 하이드레이션 이후 화면 표시만 고친 거고, 캐시된 raw HTML(`view-source`/`curl` 응답) 자체에는 여전히 이전 방문자의 `user` 값이 남는다"는 추론으로 `generateStaticParams`를 제거해 매 요청 동적 렌더링으로 전환했습니다.

**2026-12-01 재검증**: 이 "raw HTML에 남아있다"는 판단이 실제 관찰이 아니라 Next.js의 직렬화 방식에 대한 추론이었다는 걸 뒤늦게 확인했습니다. 수정 전 커밋(`9173976`)을 별도 워크트리에서 운영 빌드(`next build && next start`)로 띄워 직접 재현해봤는데:
- 로그인 세션 없이 보낸 요청 → 로그아웃 상태로 정확히 렌더링(`로그인`/`회원가입` 링크)
- 실제 로그인한 세션으로 보낸 요청 → 로그인 상태로 정확히 렌더링(`로그아웃`/`마이페이지` 링크)
- 응답 헤더도 `Cache-Control: private, no-store`였고, 빌드 산출물(`.next/server`, `.next/cache`) 어디에도 해당 상품 id로 사전 렌더링된 HTML이 없었음

즉 루트 레이아웃이 쿠키 기반 정보를 읽는 순간(`getServerSession()` 내부는 `headers()` 호출) Next.js가 이 라우트 전체를 동적 렌더링으로 전환해버려서, `generateStaticParams`가 있어도 실제로는 요청마다 새로 그려지고 있었습니다 — 두 세션의 응답이 서로 섞이지 않았습니다. 이건 Next.js의 알려진 동작과도 일치합니다([관련 글](https://dev.to/0xtanzim/the-precompute-pattern-how-to-stop-one-cookie-from-wrecking-your-entire-nextjs-app-m40): "레이아웃에서 `cookies()`를 호출하면 그 밑의 모든 페이지가 동적으로 전환된다" — `headers()`도 같은 "Dynamic API" 분류라 동일하게 적용됨), 그리고 이 동작은 `export const dynamic = "force-static"`처럼 명시적으로 우회하지 않는 한 기본으로 적용됩니다([vercel/next.js#62195](https://www.github.com/vercel/next.js/issues/62195)) — 이 프로젝트는 그런 설정을 쓴 적이 없습니다.

**결론**: `generateStaticParams`를 제거하고 공개 데이터만 `unstable_cache`(60초)로 분리한 수정 자체는(상품/상세이미지/리뷰·문의 1페이지 캐싱 유지) 더 단순하고 예측 가능한 구조라 그대로 유지할 가치가 있지만, "실제로 발생했던 세션 유출을 고친 것"이라기보다는 "이론상 우려를 선제적으로 제거한 것"에 더 가깝습니다. 라이브 환경에서 실제로 다른 사람의 정보가 노출된 사례를 직접 관찰한 기록은 없었습니다.

**더 정확히는 — `generateStaticParams`는 애초부터 아무 효과가 없었음**: 루트 레이아웃의 `getServerSession()`은 `cookies()`가 아니라 `headers()`를 읽는데(미들웨어가 쿠키로 계산해 `x-user-session` 헤더에 실어 넘겨주는 구조), `headers()`도 `cookies()`와 동일하게 Next.js의 "Dynamic API"라 레이아웃에서 호출되는 순간 그 밑의 모든 페이지가 동적 렌더링으로 전환됩니다. 즉 `generateStaticParams`는 빌드 시점에 전체 상품 id를 조회하는 쿼리를 실제로 실행시키긴 했지만(빌드 시간만 늘림), 그 결과로 정적 HTML이 만들어진 적은 한 번도 없었습니다 — 빌드 로그의 "●  (SSG)" 표시는 "이 export가 존재한다"는 라벨일 뿐, "캐싱에 성공했다"는 뜻이 아니었습니다. 제거 전/후 모두 실질적으로는 SSR(동적 렌더링)이었고, 바뀐 건 "선언을 실제 동작에 맞게 정리 + DB 조회 결과 캐싱 추가"뿐이었습니다.

**메타 태그/SEO는 이 문제와 무관함**: `generateMetadata()`(title/description/OG/Twitter 카드)는 `generateStaticParams`와 완전히 별개 함수라, 페이지가 정적이든 동적이든 매번 서버에서 실행돼 `<head>`를 채웁니다. 검색엔진·SNS 크롤러는 완성된 HTML을 받기만 하면 되므로 SSG/SSR 여부와 무관하게 정상 노출됩니다 — 재현 테스트의 raw HTML에서도 `og:title`/`twitter:card` 등이 전부 정상적으로 채워져 있는 걸 확인했습니다.

SEO가 되고 안 되고를 가르는 진짜 기준은 "정적(SSG)이냐 동적(SSR)이냐"가 아니라 **"서버가 완성된 HTML을 만들어서 주냐, 빈 뼈대만 주고 클라이언트(브라우저 JS)가 완성시키냐"**입니다. SSG(빌드 시점에 미리 완성)와 SSR(요청마다 그때 완성)은 "언제 서버가 그 작업을 하느냐"의 타이밍 차이일 뿐, 크롤러가 받는 결과물은 둘 다 "이미 완성된 HTML"이라 동일합니다. 반대로 순수 CSR(옛 SPA 방식, 서버는 빈 `<div id="root">`만 주고 메타 태그도 JS가 나중에 채움)이었다면 JS를 안 돌리는 크롤러엔 빈 페이지로 보였을 것입니다. Next.js App Router는 `"use client"` 컴포넌트도 최초 응답만큼은 서버가 먼저 렌더링해서 완성된 HTML로 내려주므로(그 다음에 하이드레이션), SSG든 SSR이든 이 프로젝트에서 메타 태그/SEO가 깨질 일은 원래 없었습니다.

**홈(`/`) ISR 적용 시 영향**: 루트 레이아웃이 `getServerSession()`(= `headers()`)을 쓰는 한, 홈을 포함한 **앱의 모든 페이지**가 같은 이유로 SSG/ISR 선언이 무시되고 동적 렌더링으로 bail-out됩니다. 홈에 `export const revalidate`만 추가해서는 실제로 적용되지 않을 가능성이 큽니다 — 로그인 상태 표시처럼 세션이 필요한 부분을 레이아웃에서 분리해 `<Suspense>`로 감싸는 구조 변경이 먼저 필요할 수 있습니다(이른바 "부분적 사전 렌더링" 패턴). 이번 조사로 확인된 사실: 추론만으로 "위험하다/안전하다"를 판단하지 말고, 운영 빌드(`next build && next start`)로 직접 띄워 로그인/비로그인 두 세션의 응답을 비교해 검증해야 합니다.

**2026-12-02 선행 작업 — 세션 읽기를 "형제"로 분리(커밋 `b565641`)**: 홈 ISR의 전제조건으로, 레이아웃이 세션을 직접 들고 있는 구조부터 풀었습니다.

- **Header**: `Header.tsx`가 받던 `user` prop(RootLayout→LayoutSection→Header로 내려오던 것)을 없애고, 로그인/로그아웃 표시만 자체적으로 `getServerSession()`을 호출하는 `HeaderAuthSection.tsx`로 떼어내 `<Suspense fallback={null}>`로 감쌌습니다.
- **AuthProvider**: `RootLayout`이 `AuthProvider`(Zustand `useAuthStore` 시딩용)를 위해 여전히 자체적으로 `await getServerSession()`을 호출하던 부분도 같은 방식으로 분리했습니다. 다만 `AuthProvider`는 `{children}`을 **감싸는 부모**였다는 점이 Header와 다른 포인트였습니다 — `AuthProvider`가 쓰는 `useAuthStore`는 React Context가 아니라 **모듈 레벨의 전역 Zustand 스토어**라서(트리 위치와 무관하게 어디서든 `useAuthStore()`로 같은 값을 읽음), `AuthProvider`가 `children`의 부모일 필요가 전혀 없었습니다(`return children`일 뿐 `Context.Provider`로 감싸는 게 아니었음). 그래서 `AuthProvider`를 세션을 직접 읽어오는 `AuthSync.tsx`로 감싸고, `RootLayout`에서 `{children}`을 감싸는 부모 자리가 아니라 **`LayoutSection`(페이지 본문)과 형제(sibling)**로 나란히 배치했습니다. 이렇게 하면 페이지 본문이 이 세션 읽기를 기다리지 않고 독립적으로 렌더링/스트리밍될 수 있습니다.
- **깜빡임 실측**: 이 과정에서 "Suspense fallback을 안 보이게(스켈레톤 없이) 하면 얼마나 깜빡이나" 직접 테스트해봤습니다. `getServerSession()`은 헤더값만 읽어서(DB 왕복 없음) 거의 즉시 끝나 실제로는 깜빡임이 거의 안 보였고, 일부러 0.8초 지연을 넣어보니 그때는 fallback(빈 영역)이 뚜렷하게 보였습니다 — 깜빡임 여부는 Suspense 자체가 아니라 **그 안의 비동기 작업이 실제로 얼마나 느린지**에 달려있다는 걸 확인했습니다(지연 테스트 코드는 확인 후 제거).
- **중요한 한계 — 이 작업만으로 ISR이 풀리는 건 아님**: Suspense로 감싸는 건 "그 부분이 끝날 때까지 형제가 안 기다리게"(스트리밍 타이밍)만 보장해줍니다. Next.js의 기본(PPR 없는) 모델에서는 "이 라우트를 렌더링하는 과정에서 Dynamic API(`cookies()`/`headers()`)가 어디서든 한 번이라도 불렸는가"로 라우트 전체의 정적/동적을 판단하기 때문에, Header나 AuthSync가 Suspense 안에 있어도 그 호출 자체는 여전히 일어나고 있어서 **라우트 전체가 여전히 동적으로 분류될 가능성이 있습니다.** 이 프로젝트의 `next.config.ts`에는 `experimental.ppr`이 켜져 있지 않습니다 — Suspense 경계를 기준으로 정적/동적을 실제로 나눠주는 건 PPR 기능이라, 이걸 켜지 않으면 지금 작업은 "스트리밍 성능 개선 + 다음 단계를 위한 구조 정리"일 뿐, "홈에 ISR이 실제로 적용된다"는 것까지는 아직 확인되지 않았습니다. **다음에 반드시 운영 빌드로 직접 검증 필요.**

**2026-12-04 운영 빌드로 직접 검증 — 결론: 현재 구조로는 ISR 불가능(확정)**: `git worktree`로 임시 환경(`tea-mall-isr-check`)을 만들어 홈에 `export const revalidate = 60`을 추가하고 `next build`를 실제로 돌려봤습니다.

- **1차 결과**: 홈(`/`)을 포함해 **모든 라우트가 예외 없이 `ƒ (Dynamic) server-rendered on demand`**로 나옴 — 데이터 조회가 전혀 없는 `/policy/privacy`, `/policy/terms` 같은 순수 정적 페이지까지도.
- **인과관계 직접 검증**: Header의 `HeaderAuthSection`과 `AuthSync`(둘 다 Suspense로 격리된 상태)를 코드에서 완전히 제거하고 다시 빌드해도 **여전히 모든 라우트가 동적**이었음 — 이 세션 읽기들이 유일한 원인이 아니었다는 뜻.
- **진짜 원인 추가 발견**: `components/common/buttons/CartLinkBtn.tsx`(Header가 모든 페이지에서 렌더링하는 장바구니 아이콘)가 `<Suspense>` 없이 `createServerSupabaseClient()` → `cookies()`를 직접 호출하고 있었음. 이 컴포넌트도 Suspense로 감싸고 Header/AuthSync를 전부 복구한 뒤 다시 빌드해도 **여전히 모든 라우트가 동적**으로 나옴.
- **최종 결론**: PPR이 꺼진 상태에서는 **Suspense로 몇 개를 감싸든 소용없음** — 트리 안에 Dynamic API(`cookies()`/`headers()`) 호출이 하나라도 있으면 그 라우트 전체가 동적으로 강제되고, 이 규칙은 Suspense 경계를 무시합니다(이론으로만 알던 걸 직접 재현해서 확정). Header(모든 페이지에 공통으로 들어가는 전역 레이아웃 조각)에 로그인 표시와 장바구니 카운트 둘 다 쿠키 기반 서버 조회가 있는 한, **이 앱의 어떤 페이지도 PPR 없이는 정적/ISR이 될 수 없음** — 홈만의 문제가 아니라 구조적 문제입니다.

**CartLinkBtn 클라이언트 전환 시도와 롤백 (커밋 `368e056` → `5c81a7c`)**: 위 결론에 따라 Header 트리의 쿠키 읽기를 없애려고, `CartLinkBtn`을 서버 컴포넌트에서 클라이언트 컴포넌트로 바꿔(`useAuthStore` + `useProductAllCart`로 직접 조회) 시도했습니다.

- 서버가 미리 계산해서 내려주던 값을 클라이언트가 마운트 후 fetch하는 구조로 바뀌면서, **전에는 없던 깜빡임**(로그인/장바구니 표시가 잠깐 비로그인처럼 보였다가 바뀌는 현상)이 새로 생겼습니다.
- `HeaderAuthSection`도 같은 이유로 클라이언트 전환하고, zustand `persist` 미들웨어로 localStorage 캐싱을 시도했습니다 — `skipHydration: true` + 수동 `rehydrate()` 방식과, `skipHydration` 없이 기본 자동 하이드레이션에 맡기는 방식 두 가지를 다 시도했지만 둘 다 깜빡임을 없애지 못했습니다.
- **원인**: zustand의 `persist`는 Next.js 같은 SSR 환경에서 서버/클라이언트 첫 렌더가 달라지는 하이드레이션 불일치를 피하려고, 캐시된 값을 **컴포넌트가 마운트된 후(effect 타이밍)**에야 적용하도록 설계되어 있습니다. 그래서 첫 페인트는 항상 기본값(비로그인처럼 보이는 상태)으로 뜨고, 그 다음에야 캐시값으로 바뀌는 게 구조적으로 불가피했습니다.
- **결론**: `CartLinkBtn`/`HeaderAuthSection`/`useAuthStore` 변경을 전부 롤백했습니다. "레이아웃 일부는 캐시, 일부는 요청마다 다르게"를 손으로 흉내내는 건 PPR(또는 그 후속인 Cache Components) 없이는 깜빡임 없이 구현하기 어렵습니다 — 이게 바로 Next.js가 그 기능들을 만든 이유라는 걸 직접 겪으며 확인했습니다.

**다음 방향: Next.js 16 업그레이드 + `use cache`(아직 착수 전)**: Next 15의 `experimental.ppr`은 여전히 실험적("프로덕션 비권장")이지만, Next 16(2025년 10월 출시)에서 **Cache Components**(`cacheComponents: true` + `use cache` 디렉티브)로 안정화됐습니다. 이 모델은 "라우트 전체가 동적이냐 정적이냐"가 아니라 "이 함수/컴포넌트를 캐시하겠다"를 명시적으로 지정하는 구조라, Header가 쿠키를 읽어도 홈의 캐시 가능한 부분은 별도로 캐시될 수 있습니다 — 지금까지 겪은 문제를 프레임워크 차원에서 해결해줍니다. 다만 메이저 버전 업그레이드라 결제(Toss)/인증/채팅까지 포함한 전체 회귀 테스트가 필요하고, 이 프로젝트엔 자동화 테스트가 전무했어서 Playwright 스모크 테스트(`tests/signin.spec.ts`)부터 먼저 구축했습니다. 업그레이드 자체는 아직 착수 전입니다.

**부수적으로 발견한 버그(수정 완료, 커밋 `868ca4d`)**: 이 ISR 검증 과정에서 `next build` 자체가 ISR과 무관하게 실패하던 버그를 발견했습니다 — `useSearchParams()`를 `<Suspense>` 없이 호출하는 페이지가 15개 있어서 프로덕션 빌드가 전혀 되지 않는 상태였습니다(Vercel에 새로 배포하면 빌드가 실패했을 버그). 전부 내부 컴포넌트로 분리 후 `<Suspense fallback={null}>`로 감싸서 수정했습니다.

**2026-12-17 — Cache Components 적용(2·3단계, 커밋 `d65c431`/`0dbbc23`)**: Next.js 16.5.1 업그레이드 후, 위에서 미뤄뒀던 `cacheComponents: true`를 실제로 켜고 적용했습니다. 이 과정에서 "왜 Suspense를 일괄로 추가해야 했는지"와 "`use cache`가 정확히 뭘 캐싱하는 것인지"가 헷갈리기 쉬워서 정리합니다.

- **`cacheComponents: true`를 켜면 뭐가 바뀌는가**: 기존 모델은 "Dynamic API(`cookies()`/`headers()`)가 라우트 어디서든 한 번이라도 불리면 그 라우트 전체를 동적으로 강제"하는 **느슨한(암묵적) 판정**이었습니다(바로 위 섹션에서 확정한 내용). Cache Components는 반대로 "기본적으로 전부 미리 구울 수 있다고 가정하고, `cookies()`/`headers()`/`params`/`searchParams`/`usePathname()`/`useSearchParams()`/캐싱 안 된 `fetch`/`new Date()`처럼 **요청마다 달라질 수 있는 값("unstable 값")**을 `<Suspense>` 경계 없이 읽으면 **빌드 자체를 에러로 막는** **엄격한(명시적) 판정**"으로 뒤집습니다. 그래서 플래그만 켜고 `"use cache"`를 한 줄도 안 써도, 기존에 아무 문제 없이 빌드되던 페이지들이 무더기로 에러를 내기 시작합니다 — 버그가 아니라 설계된 동작입니다.
- **왜 13개 라우트를 전부 "읽는 부분 분리 + Suspense"로 고쳤는가**: 이 "unstable 값"들은 성격이 서로 다른데, 전부 같은 해법(그 값을 읽는 부분만 별도 컴포넌트로 떼어내고 `<Suspense fallback={null}>`로 감싸기)으로 묶입니다.
  - **`useSearchParams()`**: Cache Components와 무관하게 **Next 13/14 때부터 있던 룰**입니다. Suspense 없이 쓰면 페이지 전체가 클라이언트 렌더링으로 빠져서 JS가 로드되기 전까지 화면이 비어 보입니다(`missing-suspense-with-csr-bailout` 공식 문서). 이건 안 쓰더라도 원래 고쳐야 했던 문제입니다.
  - **`usePathname()`**: 공식 문서에 Suspense 요구사항이 명시적으로 "Cache Components" 섹션에만 있습니다. `cacheComponents`를 안 켜면 Suspense 없이도 전혀 문제가 없고, 켠 상태에서만 "이 경로를 빌드 시점에 prerender할 수 있는지 판단이 안 돼서 **빌드가 실패**"하는, Cache Components 전용 요구사항입니다.
  - **`cookies()`/`getServerSession()`**: 클라이언트 JS 문제가 아니라 **스트리밍** 문제입니다. Suspense로 감싸면 그 값을 기다리는 동안 나머지 페이지는 먼저 내려보내고, 세션에 의존하는 부분만 따로 스트리밍합니다. 스트리밍 자체는 Cache Components 없이도 App Router 기본 기능으로 동작하지만("works without additional configuration"), Cache Components를 켜면 그 바깥 shell까지 **빌드 시점에 미리 구워서 즉시 응답**하는 추가 이득이 붙습니다.
  - 공통 패턴: `app/(admin)/layout.tsx`·`mypage/layout.tsx`처럼 레이아웃이 직접 `getServerSession()`을 호출하던 것, `QuickPanel`/`MobileBottomTabBar`가 전역으로 `usePathname()`을 쓰던 것, `order-list`/`onboarding`/`product-review/[id]`/`manage/edit/[id]`/`manage/user/[id]`/`inquiry` 계열 페이지가 `params`를 직접 await하던 것까지 — 전부 "데이터/훅을 읽는 async 컴포넌트를 분리 → `<Suspense fallback={null}>`로 감싸기" 하나의 패턴으로 해결됩니다. 상세 diff는 세션 중 만든 HTML 기록 참고(로컬 전용, 이 문서엔 요약만 남김).
- **`"use cache"`는 이 값들을 캐싱하는 게 아님 — 오히려 반대**: 공식 문서에 "Cached functions and components cannot access runtime APIs like `cookies()`, `headers()`, or `searchParams`"라고 명시돼 있습니다. 즉 `"use cache"` 스코프 안에서는 쿠키/세션/pathname 같은 "요청마다 다른 값"을 아예 읽을 수조차 없습니다. 빌드 시점에 "미리 구워지는" 건 `cacheComponents`가 켜졌을 때 생기는 **정적 shell(prerendering)** — 즉 이 unstable 값들을 안 읽는 나머지 페이지 부분이고, `"use cache"`는 완전히 별개로 **"DB 쿼리처럼 느리지만 누구에게 보여줘도 똑같은, 공개된 데이터"**를 캐싱하는 용도입니다. 실제로 `/products/[id]`의 공개 데이터 조회(`getCachedProductDetail`)를 옛날 방식(`unstable_cache` + `revalidate: 60`)에서 `"use cache"` + `cacheLife({ revalidate: 60 })`로 전환해 이 구분을 직접 확인했습니다. (참고: 마이그레이션 가이드에 따르면 `unstable_cache`는 Cache Components를 켜도 변경 없이 그대로 동작하므로, 이 전환은 필수가 아니라 새 방식을 미리 검증해본 것이었습니다.)
- **결과**: `npm run build` exit 0, 55개 라우트 전부 `◐ (Partial Prerender)` 확인.
- **(2026-12-20 갱신) 아래 "홈페이지 ISR 확장"에서 실제로 적용 완료** — 당시엔 미달성이었지만, `BestProductList`/`DiscountProductList`/`ProductList`를 전부 서버 `"use cache"` 조회로 전환했습니다.

### 홈페이지 ISR 확장, 그리고 react-query `initialData`가 정적 셸을 깨는 경우 (2026-12-18~20, 커밋 `c815f33`~`72036ad`)

바로 위에서 보류했던 홈페이지 ISR을 실제로 적용했습니다. `BestProductList`/`ProductList`/`DiscountProductList` 세 섹션 모두 `"use client"` 컴포넌트 안에서 react-query 훅(`useBestProductListQuery` 등)으로 브라우저가 직접 Supabase를 호출하던 구조였는데, `app/page.tsx`(서버 컴포넌트)에 `"use cache"` + `cacheLife({ revalidate: 60 })`로 감싼 조회 함수를 각각 만들고, 그 결과를 client 컴포넌트에 props로 전달하도록 바꿨습니다. `products/[id]`에서 이미 썼던 "서버가 미리 조회해서 초기값으로 내려주기" 패턴을 그대로 홈에 옮긴 것입니다.

**`BestProductList`/`DiscountProductList`는 수월했습니다** — react-query 훅 자체를 완전히 제거하고 그냥 props로 데이터를 받게 바꾸면 끝났습니다(둘 다 "더보기" 같은 추가 조회가 없는 고정 목록이라서). 찜(하트) 여부처럼 유저별 데이터는 각 행(`ProductCard`/`DiscountListRow`)이 이미 `useMyFavoriteIdsQuery`로 따로 조회하고 있어서 전혀 안 건드렸습니다.

**`ProductList`("추천 상품", "더보기" 페이지네이션)에서 빌드 에러를 만났습니다**: `useProductAllToMainQuery`에 react-query의 `initialData` 옵션을 추가해서 1페이지는 서버가 내려준 값을 쓰고 2페이지부터는 기존처럼 브라우저에서 조회하도록 했는데, `npm run build`가 `Error: Route "/": Next.js encountered the unstable value Date.now() in a Client Component`로 실패했습니다. 스택트레이스를 따라가 보니 `useQuery` 내부에서였습니다 — `initialData`를 주면 react-query가 그 쿼리를 **렌더링되는 바로 그 순간에 동기적으로 "성공" 상태로 확정**하면서 `dataUpdatedAt`에 `Date.now()`를 기록합니다. 문제는 `<ProductList>`가 Suspense 경계 없이 홈의 정적 셸에 바로 포함돼 있었다는 점입니다 — Cache Components는 정적 셸에 포함되는 모든 값이 "매번 같아야" 한다고 가정하는데, `Date.now()`는 호출할 때마다 다르니 이 가정이 깨진 겁니다. `BestProductList`/`DiscountProductList`는 `initialData`를 안 썼어서(혹은 쓴 쿼리가 없어서) 이 문제가 아예 발생하지 않았습니다.

**해결**: `<ProductList>` 호출부를 `<Suspense fallback={null}>`로 감쌌습니다. 실제로 뭔가를 기다리는 건 아닙니다(데이터는 이미 서버에서 다 조회해서 props로 들고 있음) — "이 하위 트리는 정적 셸이 아니라 매 요청 동적으로 처리하라"는 Next.js에 대한 신호로만 쓴 것입니다. 이렇게 고친 뒤 `npm run build`가 다시 통과했고, 홈 라우트(`/`)는 빌드 결과 표에 `Revalidate: 1m`으로 명시적으로 뜹니다 — 단, 이 컬럼은 `/products/[id]`처럼 파라미터가 있는 동적 라우트에는 안 뜨고, 홈처럼 파라미터 없는 라우트에만 표시된다는 것도 이번에 확인했습니다.

**부수적으로 정리한 것(커밋 `c63f2a6`/`3eb3e9f`)**: 위 작업 중 "`"use client"` 모듈의 값/함수를 서버 컴포넌트에서 직접 import하면 placeholder로 치환되는 문제"를 피하려고 `getDiscountPercent`/`PAGE_SIZE` 계열을 또다시 로컬에 복제하려다가, 아예 `"use client"`가 없는 중립 공유 파일로 옮기는 쪽으로 방향을 바꿨습니다. 순수 함수는 `lib/utils/product.ts`, 리터럴 상수는 `lib/constants/product.ts`(기존 `lib/constants/categories.ts`와 같은 결)로 분리해서, 서버/클라이언트 양쪽이 복제 없이 같은 파일을 import하도록 정리했습니다.

### Next.js 16 업그레이드를 위한 안전망 — Playwright E2E 스모크 테스트 도입

이 프로젝트는 자동화 테스트가 전무한 상태였습니다. ISR 문제를 풀려면 결제(Toss)/인증/채팅까지 포함한 메이저 버전(Next.js 16) 업그레이드가 필요한데, 안전망 없이 바로 올리는 건 위험해서 먼저 최소한의 E2E 스모크 테스트부터 구축했습니다.

**구성한 것**: `@playwright/test` + `dotenv`를 devDependencies로 추가, `playwright.config.ts`(`.env.test`에서 테스트 계정 정보를 읽어 `baseURL`로 사용), `tests/signin.spec.ts`(로그인 → 헤더에 "마이페이지" 노출 확인), `package.json`에 `test:e2e` 스크립트, `.gitignore`에 `test-results/`/`playwright-report/` 추가. 테스트 계정은 실제 서비스 계정과 분리하고 비밀번호는 `.env.test`(git 제외)로 분리했습니다.

**발견한 문제 1 — dev 모드에서 테스트하면 안 됨**: `next dev`로 띄운 서버에 대해 테스트를 돌리니 `Failed to find Server Action "<hash>". This request might be from an older or newer deployment.` 에러로 로그인이 실패했습니다. 수동 로그인은 정상 작동해서 계정 문제가 아님을 먼저 확인했고, 원인은 이 세션 동안 수많은 파일을 고치며 dev 서버가 반복적으로 핫 리로드되면서, 페이지에 임베드된 Server Action ID와 서버의 현재 액션 레지스트리가 어긋난 것으로 판단됩니다. **해결**: 운영 빌드(`next build && next start -p 3102`)로 띄운 서버를 대상으로 테스트하도록 전환 — 통과함. 평소 간단한 확인은 `next dev`로도 보통 괜찮지만, 업그레이드 검증처럼 신뢰도가 중요한 순간에는 운영 빌드로 테스트하는 걸 기본으로 합니다.

**발견한 문제 2 — Playwright는 Node 20+ 필요**: 이 프로젝트의 기본 Node는 nvm으로 관리되는 18.18.2인데, Playwright 최신 버전은 Node 20 미만에서 실행 자체가 막힙니다(경고가 아니라 하드 블록). Mac/Linux의 nvm에는 `nvm exec <버전> <명령어>`처럼 전역 설정을 안 바꾸고 "이번 한 번만 다른 버전"으로 실행하는 기능이 있는데, Windows용 nvm(nvm-windows)에는 이 기능이 없습니다. 그래서:
- `.nvmrc`(`20.19.2`)를 추가해 이 프로젝트가 필요로 하는 버전을 명시(나중에 기본 Node를 올리기로 하면 `nvm use` 한 줄로 전환 가능)
- 당장은 전역 기본값을 바꾸지 않기로 하고, `test:e2e` 스크립트 자체에 Node 20 경로를 `PATH`에 임시로 끼워넣는 방식으로 우회(이 머신의 절대경로라 다른 기기에서는 경로를 맞게 고쳐야 함 — 완전히 포터블한 해법은 아니고, 결국 기본 Node를 20으로 올리는 게 제일 깔끔한 정리)

**결과**: 운영 빌드 기준으로 로그인 스모크 테스트 통과 확인. 이후 Next.js 16 업그레이드를 진행할 때 이 테스트로 핵심 로그인 플로우가 깨지지 않았는지 최소한의 확인이 가능해졌습니다.

**2026-12-16 완료(다른 기기, 커밋 `bf4c87a`)**: `.github/workflows/e2e.yml` 추가 — main에 push/PR마다 운영 빌드 후 Playwright 테스트 자동 실행, README에 상태 배지 추가.

**CI 실제로 돌려보며 겪은 문제들**:
- **시크릿 미등록으로 Build 단계 실패**: 워크플로우가 `${{ secrets.NEXT_PUBLIC_SUPABASE_URL }}` 등 11개 시크릿을 참조하는데 저장소에 하나도 등록돼 있지 않아서, `next.config.ts`가 빌드 시작부터 `new URL(undefined!)`로 즉시 터졌음. `gh secret set -f .env` / `-f .env.test`로 일괄 등록(파일별로 키가 안 겹쳐서 두 번 실행하면 끝) 후 `gh run rerun`으로 재실행해 해결.
- **`ubuntu-latest`의 일시적 불안정**: Playwright 브라우저 설치(`--with-deps`) 중 `apt-get`이 `packages.microsoft.com` 저장소에서 403(서명 안 됨) 에러를 내며 실패. 로그 확인 결과 `ubuntu-latest`가 아직 불안정한 신규 코드네임(`resolute`, 26.04 추정)을 가리키고 있었음 — 우리 설정 문제가 아니라 GitHub 러너 이미지 쪽 문제. `runs-on: ubuntu-24.04`(안정 LTS)로 고정해 회피.
- **리포트 아티팩트가 항상 비어있음**: "Upload Playwright report" 단계가 `playwright-report/`를 못 찾는다는 경고가 매번 떴음 — `playwright.config.ts`에 `reporter` 옵션 자체가 없어서 그 폴더가 생성되지 않고 있었음. `reporter: "html"` 추가로 해결.
- **실패 원인을 알 방법이 없었음**: 테스트가 실패해도 스크린샷/트레이스가 전혀 안 남는 상태였음(`screenshot`/`trace` 옵션 자체가 없어서 기본값 `off`). `screenshot: "only-on-failure"`, `trace: "retain-on-failure"` 추가 — 성공 시엔 오버헤드 없고 실패 시에만 화면·DOM 스냅샷·콘솔 로그·네트워크까지 포함된 트레이스가 HTML 리포트에 남음.

### 쿠키 쓰기 실패 로그를 지웠다가, 로그인 실패를 조용히 삼킬 뻔한 수정

`createServerSupabaseClient`의 쿠키 `set`/`remove`에 `console.log("error", error)`가 있었는데, 바로 옆 주석에 "Server Component에서 호출됐다면 무시해도 된다"고 적혀 있어서 그냥 로그만 지웠습니다. Server Component 렌더링 중엔 Next.js가 쿠키를 읽기 전용으로 강제해서 `set`이 항상 실패하는 게 정상 동작이고, 미들웨어가 이미 세션을 갱신해주니 무시해도 맞는 판단이었습니다.

그런데 "이 함수를 쓰는 다른 곳엔 이 콘솔 에러가 필요한 경우도 있지 않냐"는 질문을 받고 호출부를 다시 전부 확인해보니, `createServerSupabaseClient` **하나를 Server Component(`page.tsx`)뿐 아니라 로그인(`signInUser`) 같은 Server Action, OAuth 콜백 같은 Route Handler에서도 똑같이 쓰고 있었습니다.** Server Action/Route Handler는 응답이 아직 확정되기 전이라 쿠키 쓰기가 실제로 성공해야 하는 컨텍스트인데, 같은 `catch` 블록을 공유하다 보니 "항상 무해한 실패"와 "로그인 세션이 실제로 안 심기는 실패"를 구분하지 못하고 있었습니다. 로그를 통째로 지우면 후자도 조용히 삼켜져서, 로그인은 성공한 것처럼 보이는데 세션 쿠키는 안 심긴 상황을 디버깅할 방법이 없어질 뻔했습니다.

그래서 함수를 두 개로 나눴습니다 — Server Component용(`createServerSupabaseClient`, set/remove가 아예 아무 것도 안 함)과 Server Action/Route Handler용(`createActionSupabaseClient`, 실패하면 `console.error`로 실제로 남김). `lib/actions/*.ts`와 `app/api/auth/callback/route.ts`의 호출부를 전부 후자로 옮겼습니다.

### 이미지 업로더 두 개를 하나로 합치다가 발견한, 원래부터 있던 버그

상품 등록/수정 폼의 대표 이미지 업로더(사각, 삭제가능)와 프로필/온보딩의 이미지 업로더(원형, 삭제불가)가 드래그앤드롭·업로드 로직을 거의 그대로 복붙하고 있어서, `components/common/ImagePreview.tsx`로 합치고 `variant` prop으로 모양만 가르기로 했습니다. 다 합치고 나서 "결과적으로 모양만 바뀌고 안은 다 똑같은 거냐"는 질문을 받고 코드를 다시 짚어보다가, 두 컴포넌트 모두 가지고 있던 기존 버그를 하나 발견했습니다.

`hooks/useImagePreview.ts`의 `onUpload`는 파일 확장자가 이상하면 `toast.error`만 띄우고 아무 상태도 안 바꾸는데, 이 컴포넌트를 쓰는 쪽(`EditProductForm.tsx`, 프로필 수정, 온보딩)은 전부 업로드 성공/실패를 확인하지 않고 **무조건** 기존 이미지 URL 상태(`mainImage`/`profileImage`)를 비우고 있었습니다. 그래서 수정 중인 상품/프로필에 이미지가 아닌 파일을 잘못 선택하기만 해도, 화면엔 "업로드 해주세요" 빈 상태가 뜨고, 그 상태로 제출하면 **실제로 기존 이미지가 DB에서 null로 덮어써질 수 있는** 경로였습니다. 두 컴포넌트가 따로 있을 때부터 각자 가지고 있던 문제라, 합치는 작업을 안 했으면 한동안 더 발견 못 했을 수도 있습니다.

`onUpload`가 성공 여부를 `boolean`으로 돌려주도록 바꾸고, 호출부들이 그 값을 보고 성공했을 때만 기존 이미지 상태를 비우도록 고쳤습니다.

### 모달을 열면 배경 스크롤이 맨 위로 튀던 버그

손수 만든 `Modal`을 shadcn Dialog(Radix)로 교체한 뒤, 모달을 여는 순간 배경 페이지 스크롤이 항상 맨 위로 리셋되는 증상이 보고됐습니다. 처음엔 Radix가 열릴 때 포커스를 옮기면서(`onOpenAutoFocus`) `scrollIntoView` 비슷한 부작용을 내는 거라 추측해 `preventDefault`로 막아봤지만 증상은 그대로였고, 오히려 배경에 `aria-hidden`이 걸린 포커스 요소 경고만 새로 생겼습니다. 다음엔 `<body>`의 `min-h-screen flex flex-col`이 원인이라 보고 그 클래스를 별도 wrapper `div`로 옮겨봤는데, 그래도 재현됐습니다.

브라우저 자동화로 모달 열기 전/후의 `scrollHeight`, `overflow`, `body`의 실제 렌더링 높이(`getBoundingClientRect`)를 직접 찍어보고서야 진짜 원인을 찾았습니다. `styles/globals.css`에 `html, body { height: 100% }`가 있었고, 이건 `min-height`가 아니라 **고정값**이라 `<body>`가 항상 정확히 뷰포트 높이 박스였습니다 — 실제 내용은 그보다 길어도 `overflow: visible`(기본값) 덕분에 박스 밖으로 삐져나와 보였고, 그 삐져나온 부분을 `<html>`이 스크롤해서 보여주던 구조였습니다. Radix Dialog가 모달이 열려있는 동안 배경 스크롤을 막으려고 `<body>`에 `overflow: hidden`을 거는데, 이미 뷰포트 높이로 고정된 박스에 `overflow: hidden`이 걸리면 삐져나와 있던 내용이 그대로 잘려버려서 `scrollHeight`가 뷰포트 높이와 같아지고, 스크롤 가능 범위 자체가 사라지며 스크롤 위치가 0으로 강제됐던 것입니다. `height: 100%`를 `body`에서 빼고 `html`에만 남겨서, `body`는 `min-h-screen`(최소값)에 맞춰 내용 길이대로 자연스럽게 늘어나도록 고쳤습니다. 모달 마이그레이션 때는 멀쩡해 보였다가 뒤늦게 터진 건, 이전의 손수 만든 `Modal`은 배경 스크롤을 막는 로직 자체가 없어서 이 CSS 문제가 애초에 드러날 일이 없었기 때문입니다. [Full-bleed 레이아웃이 유발한 가로 스크롤과 2차 버그](#full-bleed-레이아웃이-유발한-가로-스크롤과-2차-버그)와 마찬가지로, `html`/`body` 중 어느 쪽에 overflow 관련 스타일을 거는지에 따라 전혀 다른 부작용이 나는 사례였습니다.

### 상품 폼 중복 state를 훅으로 묶다가 발견한, 정가 검증 누락

`ProductForm.tsx`(등록)와 `EditProductForm.tsx`(수정)는 `name`/`price`/`category`/`selectedSizes`/`stockBySize` 등 state 13개와 `handleCategoryClick`/`handleSizeToggle`/`handleStockChange` 핸들러 3개를 초기값만 다르게, 글자 하나 안 틀리고 중복 보유하고 있었습니다. 그걸 넘겨받는 `ProductFormFields`도 약 30개 props를 그대로 다 받고 있었고요. `useProductFormFields(initialProduct?)` 공용 훅으로 양쪽 폼의 중복을 제거했습니다 — `initialProduct`가 있으면(수정) 그 값으로, 없으면(등록) 빈 값으로 초기화하도록 통일했습니다.

줄이는 작업은 두 단계로 나눠 진행했습니다. 먼저 단순 입력 필드 9개(`name`/`description`/`price`/`discountType`/`discountValue`/`tags`/`subcategory`/`gender`/`color`)를 개별 `useState` 9개 대신 `fields` 객체 하나 + 제네릭 `onChange<K extends keyof Fields>(field: K, value: Fields[K])` 하나로 묶었습니다(1차, 훅 내부만 — 이때는 호출하는 폼이 `fields`를 다시 풀어서 예전처럼 개별 prop으로 넘기고 있어서 `ProductFormFields` 쪽엔 변화가 없었습니다). 이어서 그 `fields`/`onChange`를 `ProductFormFields`와 하위 `BasicInfoSection`/`DescriptionSection`까지 그대로 전달하도록 Props 자체를 바꿔서(2차), `ProductFormFields`가 받던 props를 약 30개에서 19개로 줄였습니다. `category`/`selectedSizes`/`stockBySize`/`singleStock`은 바뀔 때 다른 state까지 같이 리셋하거나(카테고리 변경 시 하위카테고리/사이즈/재고 초기화) 맵의 특정 키만 병합해야 하는 부수효과가 있어서, 범용 `onChange`로 뭉개지 않고 전용 핸들러로 그대로 남겨뒀습니다.

중복 제거 자체와는 별개로, 이 과정에서 `handleSubmit`의 필수값 검증을 다시 들여다보다가 기존부터 있던 문제를 하나 발견했습니다. 정가 검증이 `!price`(빈 문자열인지)만 확인하고 있어서, `"-5000"`처럼 비어있지 않은 음수 문자열이나 `Number()`로 변환하면 `NaN`이 되는 값도 그대로 통과해 DB에 저장될 수 있는 상태였습니다. `<input type="number">`는 HTML 속성일 뿐이라 `e.target.value`는 항상 문자열이고, 사용자가 입력 중 중간 상태(`"-"`, 빈 값 등)를 만들어도 브라우저가 완벽히 막아주지는 않기 때문입니다. `rawPrice = Number(price)`를 검증 전에 미리 계산해 `Number.isNaN(rawPrice) || rawPrice <= 0` 체크를 추가했습니다. 동시에, 여러 필드를 하나의 `||` 조건으로 묶어 공통 토스트 문구 하나만 보여주던 방식도 필드별 개별 `if`-`return` + 구체적인 토스트 문구로 쪼개서, 어떤 필드가 문제인지 바로 알 수 있게 바꿨습니다.
