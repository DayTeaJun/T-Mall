import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { publicSupabase } from "@/lib/config/supabase/publicClient";
import { getDiscountPercent } from "@/lib/utils/product";
import {
  PRODUCT_LIST_CACHE_TAG,
  PRODUCT_LIST_PAGE_SIZE,
} from "@/lib/constants/product";
import { ProductType } from "@/types/product";
import MainCarousel from "./_components/MainCarousel";
import BestProductList from "./_components/BestProductList";
import DiscountProductList from "./_components/DiscountProductList";
import ProductList from "./_components/ProductList";
import SideQuickMenu from "./_components/SideQuickMenu";
import QuickCategory from "./_components/QuickCategory";
import MiddleBanner from "./_components/MiddleBanner";

// "실시간 베스트" 섹션 - 로그인 여부와 무관한 공개 데이터(찜 개수는 집계값일
// 뿐 "내가 찜했는지" 여부는 ProductCard가 별도로 조회함)라 "use cache"로
// 60초간 재사용. (favorite_count만 집계되고, 개인별 찜 여부는 섞이지 않음)
async function getCachedBestProductList(): Promise<ProductType[]> {
  "use cache";
  cacheLife({ revalidate: 60 });
  cacheTag(PRODUCT_LIST_CACHE_TAG);

  const { data, error } = await publicSupabase
    .from("v_products_with_favorites")
    .select("*")
    .eq("deleted", false)
    .gt("total_stock", 0)
    .order("sales_count", { ascending: false })
    .limit(8);

  // 조회 실패를 빈 배열로 넘기면 "상품 없음"으로 캐시되므로, 실패 시에는 throw
  // (아래 두 함수도 동일)
  if (error) throw new Error(`실시간 베스트 조회 실패: ${error.message}`);

  return data as unknown as ProductType[];
}

// DiscountProductList.tsx와 동일한 구성 공유
const DISCOUNT_COLUMN_GROUPS: { label: string; categories: string[] }[] = [
  { label: "의류", categories: ["의류"] },
  { label: "신발", categories: ["신발"] },
  { label: "가방·액세서리", categories: ["가방", "액세서리"] },
];
const DISCOUNT_CANDIDATE_POOL = 10;
const DISCOUNT_ITEMS_PER_COLUMN = 2;

// 할인 특가 섹션 - 역시 공개 데이터라 "use cache"로 60초간 재사용
async function getCachedDiscountProductList(): Promise<
  { label: string; products: ProductType[] }[]
> {
  "use cache";
  cacheLife({ revalidate: 60 });
  cacheTag(PRODUCT_LIST_CACHE_TAG);

  const results = await Promise.all(
    DISCOUNT_COLUMN_GROUPS.map(async (group) => {
      const { data, error } = await publicSupabase
        .from("v_products_with_favorites")
        .select("*")
        .eq("deleted", false)
        .gt("total_stock", 0)
        .in("category", group.categories)
        .not("discount_value", "is", null)
        .order("discount_value", { ascending: false })
        .limit(DISCOUNT_CANDIDATE_POOL);

      if (error) throw new Error(`할인 특가 조회 실패: ${error.message}`);

      const products = (data as unknown as ProductType[])
        .sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a))
        .slice(0, DISCOUNT_ITEMS_PER_COLUMN);

      return { label: group.label, products };
    }),
  );

  return results.filter((col) => col.products.length > 0);
}

// "추천 상품" 섹션의 1페이지 - 역시 공개 데이터라 "use cache"로 60초간 재사용.
// 2페이지부터("더보기" 클릭)는 캐시 대상이 아니라 클라이언트에서 그때그때 조회함.
async function getCachedProductAllToMain(): Promise<{
  data: ProductType[];
  count: number;
}> {
  "use cache";
  cacheLife({ revalidate: 60 });
  cacheTag(PRODUCT_LIST_CACHE_TAG);

  const { data, count, error } = await publicSupabase
    .from("v_products_with_favorites")
    .select("*", { count: "exact" })
    .eq("deleted", false)
    .gt("total_stock", 0)
    .order("created_at", { ascending: false })
    .range(0, PRODUCT_LIST_PAGE_SIZE - 1);

  if (error) throw new Error(`추천 상품 조회 실패: ${error.message}`);

  return { data: data as unknown as ProductType[], count: count ?? 0 };
}

export default async function Home() {
  const [discountColumns, bestProducts, productListPage1] = await Promise.all([
    getCachedDiscountProductList(),
    getCachedBestProductList(),
    getCachedProductAllToMain(),
  ]);

  return (
    <div className="w-full sm:mt-4 mt-0 mb-16">
      <section className="text-center w-full">
        <div className="hidden sm:block mb-6">
          <h1 className="text-3xl font-bold text-green-600 tracking-tight">
            T-Mall
          </h1>
          <p className="text-gray-500 mt-2 text-sm">
            사이즈, 핏, 가격까지 한 번에 비교하고 고르는 남녀 공용부터 트렌디
            라인
          </p>
        </div>
        <MainCarousel />
      </section>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-8">
        <div className="mt-8">
          <MiddleBanner />
        </div>

        <div className="py-8">
          <QuickCategory />
        </div>

        <div className="flex flex-col gap-16">
          <DiscountProductList columns={discountColumns} />

          <BestProductList products={bestProducts} />

          <section className="w-full">
            <div className="mb-6">
              <h2 className="text-2xl font-bold tracking-tight text-gray-900">
                추천 상품
              </h2>
              <p className="text-sm text-gray-400 mt-1">
                취향을 저격할 다음 아이템을 만나보세요
              </p>
            </div>
            <Suspense fallback={null}>
              <ProductList
                initialProducts={productListPage1.data}
                initialTotalCount={productListPage1.count}
              />
            </Suspense>
          </section>
        </div>

        <aside className="hidden 2xl:block absolute top-0 -right-24 w-28 h-full z-40">
          <div className="sticky top-32">
            <SideQuickMenu />
          </div>
        </aside>
      </div>
    </div>
  );
}
