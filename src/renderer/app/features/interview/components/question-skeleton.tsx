import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";

export function QuestionSkeleton() {
  const { t } = useTranslation("questions");
  return (
    <Loading label={t("loader.preparing")} className="gap-6 px-5 pt-6 pb-7 sm:px-8 sm:pt-7">
      <div className="flex flex-col gap-5 border-b pb-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-8 w-3/5" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-16 rounded-xl" />
        <Skeleton className="h-16 rounded-xl" />
        <Skeleton className="h-16 rounded-xl" />
      </div>
    </Loading>
  );
}
