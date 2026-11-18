import { requireUserPage } from "@/lib/auth/session";
import { listModules } from "@/services/catalog";
import { likeCount } from "@/services/likes";
import { AppShell } from "@/components/layout/app-shell";
import { LikesProvider } from "@/components/user/likes-provider";

export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUserPage();
  const [modules, likes] = await Promise.all([listModules(), likeCount(user.id)]);
  return (
    <LikesProvider initialCount={likes}>
      <AppShell user={{ name: user.name }} modules={modules.map((m) => ({ name: m.name, slug: m.slug, icon: m.icon }))}>
        {children}
      </AppShell>
    </LikesProvider>
  );
}
