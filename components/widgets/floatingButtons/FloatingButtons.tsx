import { createServerSupabaseClient } from "@/lib/config/supabase/server/server";
import FloatingButtonsClient from "./FloatingButtonsClient";

export default async function FloatingButtons() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return <FloatingButtonsClient isLoggedIn={!!user} />;
}
