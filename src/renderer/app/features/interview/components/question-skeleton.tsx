import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";

export function QuestionSkeleton() {
  const { t } = useTranslation("questions");
  return (
    <Loading
      label={t("loader.preparing")}
      className="gap-7 px-5 pt-6 pb-8 sm:px-8 lg:px-12 short:gap-6 short:pt-5"
    >
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-8 w-3/5" />
      </div>
      <Skeleton className="h-60 rounded-xl" />
    </Loading>
  );
}
