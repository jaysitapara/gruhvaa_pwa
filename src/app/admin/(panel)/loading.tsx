import { ArchLoader } from "@/components/motion/arch-loader";

export default function AdminLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-ink">
      <ArchLoader size={48} />
    </div>
  );
}
