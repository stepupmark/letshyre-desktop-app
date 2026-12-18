import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";

export function QuestionSkeleton() {
  const { t } = useTranslation("questions");
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Loading label={t("loader.preparing")} className="gap-0">
        <div className="flex flex-col gap-3 border-b p-5 sm:p-7">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-6 w-4/5" />
          <Skeleton className="h-6 w-3/5" />
        </div>
        <div className="flex flex-col gap-2 p-5 sm:p-7">
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-14 rounded-lg" />
        </div>
      </Loading>
    </div>
  );
}
