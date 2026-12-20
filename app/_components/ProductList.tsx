"use client";

import { useState } from "react";
import { useProductAllToMainQuery } from "@/lib/queries/products";
import ProductCard from "../../components/common/productCard/ProductCard";
import ProductCardSkeleton from "../../components/common/productCard/ProductCardSkeleton";
import { ProductType } from "@/types/product";
import { PRODUCT_LIST_PAGE_SIZE as PAGE_SIZE } from "@/lib/constants/product";

export default function ProductList({
  initialProducts,
  initialTotalCount,
}: {
  initialProducts: ProductType[];
  initialTotalCount: number;
}) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<ProductType[]>(initialProducts);

  const { data: products, totalCount, isLoading } = useProductAllToMainQuery(
    page,
    PAGE_SIZE,
    { data: initialProducts, count: initialTotalCount },
  );

  // 페이지가 바뀌어 새 데이터가 도착하면 기존 목록 뒤에 이어붙임 (1페이지는 새로 시작)
  // - effect 대신 렌더링 중 비교로 처리 (react-hooks/set-state-in-effect 권장 패턴)
  const [prevProducts, setPrevProducts] = useState(products);
  if (products !== prevProducts) {
    setPrevProducts(products);
    if (products) {
      setItems((prev) => (page === 1 ? products : [...prev, ...products]));
    }
  }

  const hasMore = items.length < totalCount;

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
        {items.map((product) => (
          <ProductCard key={product.id} products={product} />
        ))}
        {isLoading &&
          Array.from({ length: PAGE_SIZE }).map((_, idx) => (
            <ProductCardSkeleton key={`skeleton-${idx}`} />
          ))}
      </section>

      {!isLoading && hasMore && (
        <button
          type="button"
          onClick={() => setPage((p) => p + 1)}
          className="mx-auto px-6 py-2.5 border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          더보기
        </button>
      )}
    </div>
  );
}
