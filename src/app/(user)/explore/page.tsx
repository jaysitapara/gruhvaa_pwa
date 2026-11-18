import { redirect } from "next/navigation";

/** Explore was merged into Home — keep old links and installed-app shortcuts working. */
export default function ExplorePage() {
  redirect("/");
}
