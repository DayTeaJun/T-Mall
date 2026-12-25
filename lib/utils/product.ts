import { ProductType } from "@/types/product";

// "use client" 없는 중립 유틸 - 서버/클라이언트 양쪽에서 그대로 import해서 써도
// 안전함. "use client" 파일의 함수/값을 서버 컴포넌트에서 직접 import하면
// 런타임에 실제 값이 아닌 참조 placeholder로 치환되는 문제가 있어 이렇게 분리함.

// 실제 할인율(%) 계산 - discount_type이 fixed(정액)인 경우 discount_value가
// 원 단위라서 percentage 상품과 그대로 비교/정렬할 수 없어 정가 대비 비율로 환산
export function getDiscountPercent(product: ProductType) {
  if (!product.original_price || product.original_price <= product.price) {
    return 0;
  }
  return Math.round(
    ((product.original_price - product.price) / product.original_price) * 100,
  );
}

// 상품 상세 캐시("use cache")의 태그 - 상품별로 따로 비울 수 있게 id를 포함
export function getProductCacheTag(id: string) {
  return `product-${id}`;
}
