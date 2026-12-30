import { createServerSupabaseClient } from "@/lib/config/supabase/server/server";
import { getServerSession } from "@/lib/config/supabase/server/getServerSession";
import CartLinkBtnClient from "./CartLinkBtnClient";

export default async function CartLinkBtn() {
  // auth.getUser()는 Supabase 인증 서버로 네트워크 왕복이 발생해서 응답
  // 속도가 들쭉날쭉함 - 미들웨어가 이미 확인해둔 값을 헤더로 재활용하는
  // getServerSession()을 쓰면 왕복 없이 바로 알 수 있음 (HeaderAuthSection과 동일)
  const { user } = await getServerSession();

  const supabase = await createServerSupabaseClient();

  let cartCount = 0;

  if (user) {
    const { count, error } = await supabase
      .from("cart_items")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id);

    if (!error && typeof count === "number") {
      cartCount = count;
    }
  }

  return <CartLinkBtnClient cartCount={cartCount} isLoggedIn={!!user} />;
}
