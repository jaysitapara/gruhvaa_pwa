import { ItemGridSkeleton } from "@/components/user/cards";
import { ArchLoader } from "@/components/motion/arch-loader";

export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="flex h-14 items-center justify-center text-primary lg:h-16">
        <ArchLoader size={30} />
      </div>
      <div className="container-app pb-8 pt-3 lg:pt-6">
        <div className="skeleton h-3 w-24 rounded-sm" />
        <div className="skeleton mt-3 h-10 w-2/3 max-w-md rounded-sm" />
        <div className="skeleton mt-4 h-4 w-full max-w-lg rounded-sm" />
      </div>
      <div className="container-app">
        <ItemGridSkeleton count={8} />
      </div>
    </div>
  );
}
