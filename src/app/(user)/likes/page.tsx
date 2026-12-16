import { redirect } from "next/navigation";

/** "My Likes" became "My Home" — keep old links and installed-app shortcuts working. */
export default function LikesRedirect() {
  redirect("/my-home");
}
