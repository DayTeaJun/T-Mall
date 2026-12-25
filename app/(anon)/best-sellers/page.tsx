import { cacheLife, cacheTag } from "next/cache";
import { publicSupabase } from "@/lib/config/supabase/publicClient";
import { PRODUCT_LIST_CACHE_TAG } from "@/lib/constants/product";
import { ProductType } from "@/types/product";
import ProductCard from "@/components/common/productCard/ProductCard";
import FeaturedProductCard from "@/components/common/productCard/FeaturedProductCard";

const TOTAL_COUNT = 13;
const FEATURED_COUNT = 3;

async function getCachedBestSellers(): Promise<ProductType[]> {
  "use cache";
  cacheLife({ revalidate: 60 });
  cacheTag(PRODUCT_LIST_CACHE_TAG);

  const { data, error } = await publicSupabase
    .from("v_products_with_favorites")
    .select("*")
    .eq("deleted", false)
    .gt("total_stock", 0)
    .order("sales_count", { ascending: false })
    .limit(TOTAL_COUNT);

  // 조회 실패를 빈 배열로 넘기면 "상품 없음"으로 캐시되므로, 실패 시에는 throw
  if (error) throw new Error(`베스트셀러 조회 실패: ${error.message}`);

  return data as unknown as ProductType[];
}

export default async function BestSellersPage() {
  const products = await getCachedBestSellers();

  const featured = products.slice(0, FEATURED_COUNT);
  const rest = products.slice(FEATURED_COUNT);

  return (
    <main className="max-w-7xl mx-auto px-4 pb-8 sm:pb-12">
      <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen bg-[#2b241f] py-8 sm:py-26">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-10">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              지금 가장 잘 팔리는 상품
            </h1>
            <p className="text-sm sm:text-base text-gray-300 mt-2">
              판매량 기준으로 가장 인기 있는 상품들을 모았습니다
            </p>
          </div>

          {products.length === 0 ? (
            <div className="py-20 text-center text-gray-400 text-sm">
              등록된 상품이 없습니다.
            </div>
          ) : (
            <section className="grid grid-cols-3 gap-3 sm:gap-6">
              {featured.map((product) => (
                <FeaturedProductCard
                  key={product.id}
                  product={product}
                  eyebrow={[product.category, product.subcategory]
                    .filter(Boolean)
                    .join(" · ")}
                />
              ))}
            </section>
          )}
        </div>
      </div>

      <div className="mt-20">
        <p className="text-xl font-semibold text-gray-700 mb-6">
          더 많은 베스트셀러
        </p>
        {rest.length > 0 && (
          <section className="grid grid-cols-2 gap-6 gap-y-20 md:grid-cols-4 lg:grid-cols-5">
            {rest.map((product) => (
              <ProductCard key={product.id} products={product} />
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
