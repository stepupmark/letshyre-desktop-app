import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";

export function QuestionSkeleton() {
  const { t } = useTranslation("questions");
  return (
    <Loading
      label={t("loader.preparing")}
      className="mx-auto w-full max-w-interview gap-8 px-5 pt-2 pb-8 sm:px-8 lg:px-12"
    >
      <Skeleton className="h-8 w-3/5" />
      <Skeleton className="h-60 rounded-xl" />
    </Loading>
  );
}
