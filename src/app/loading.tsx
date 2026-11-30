import { LoadingState } from "@/components/shared";

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <LoadingState label="Loading TRUVO workspace..." />
    </div>
  );
}
