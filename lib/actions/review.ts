"use server";

import { updateTag } from "next/cache";
import { createActionSupabaseClient } from "../config/supabase/server/server";
import { getProductCacheTag } from "../utils/product";
import { PRODUCT_LIST_CACHE_TAG } from "../constants/product";

// 리뷰 작성 후 상품의 rating_map 갱신. 평균 별점/리뷰 수가 상품 목록·상세의
// "use cache" 캐시에 바로 반영되도록 Server Action에서 처리하고 updateTag로 비움
export async function updateProductRatingMap(productId: string, rating: number) {
  const supabase = await createActionSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("로그인이 필요합니다.");
  }

  const { data: productData, error: fetchError } = await supabase
    .from("products")
    .select("rating_map")
    .eq("id", productId)
    .single();

  if (fetchError) {
    throw new Error("상품 정보 조회 실패: " + fetchError.message);
  }

  const currentMap = (productData?.rating_map ?? {}) as Record<
    string,
    number
  >;

  const updatedRatingMap = {
    ...currentMap,
    [user.id]: rating,
  };

  const { error: updateError } = await supabase
    .from("products")
    .update({ rating_map: updatedRatingMap })
    .eq("id", productId);

  if (updateError) {
    throw new Error("상품 정보 업데이트 실패: " + updateError.message);
  }

  updateTag(getProductCacheTag(productId));
  updateTag(PRODUCT_LIST_CACHE_TAG);
}
