import { cacheLife } from "next/cache";
import { publicSupabase } from "@/lib/config/supabase/publicClient";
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

  const { data, error } = await publicSupabase
    .from("v_products_with_favorites")
    .select("*")
    .eq("deleted", false)
    .gt("total_stock", 0)
    .order("sales_count", { ascending: false })
    .limit(8);

  if (error) return [];

  return (data ?? []) as unknown as ProductType[];
}

export default async function Home() {
  const bestProducts = await getCachedBestProductList();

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
          <DiscountProductList />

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
            <ProductList />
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
