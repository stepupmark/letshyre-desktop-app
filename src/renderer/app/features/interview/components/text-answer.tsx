import { PenLine } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { TEXT_ANSWER_MAX } from "@shared/interview/interview.schema";
import { Notice } from "@/components/notice";
import { Textarea } from "@/components/ui/textarea";
import { guardedInputProps } from "../lib/guarded-input";
import { WORD_GUIDE, countWords } from "../lib/word-guide";

type TextAnswerProps = {
  value: string;
  onChange: (next: string) => void;
  onBlur: () => void;
  errorId?: string | undefined;
};

export function TextAnswer({ value, onChange, onBlur, errorId }: TextAnswerProps) {
  const { t } = useTranslation("questions");
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const inputId = useId();
  const guideId = useId();
  const words = countWords(value);
  return (
    <div className="flex flex-col gap-2.5">
      <Notice
        id={guideId}
        tone="info"
        icon={PenLine}
        title={t("typing.guideTitle")}
        className="transition-opacity duration-(--duration-base) in-data-sent:opacity-50"
      >
        {t("typing.guide", { max: WORD_GUIDE })}
      </Notice>
      <label htmlFor={inputId} className="sr-only">
        {t("typing.answerLabel")}
      </label>
      <Textarea
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        maxLength={TEXT_ANSWER_MAX}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId ? `${guideId} ${errorId}` : guideId}
        {...guardedInputProps}
        onPaste={(event) => {
          event.preventDefault();
          setPasteBlocked(true);
        }}
        placeholder={t("typing.placeholder")}
        className="max-h-[45dvh] min-h-43 resize-none rounded-xl bg-card px-5 py-4 text-base leading-7 placeholder:text-faint-foreground in-data-sent:border-border in-data-sent:bg-subtle md:text-base"
      />
      <p className="flex flex-wrap gap-x-1.5 text-sm text-muted-foreground transition-opacity duration-(--duration-base) in-data-sent:opacity-50">
        <span className="font-figures">{t("typing.words", { count: words, max: WORD_GUIDE })}</span>
        <span role="status" className="font-medium text-warning">
          {words > WORD_GUIDE && t("typing.tooLong")}
        </span>
      </p>
      {pasteBlocked && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("code.pasteDisabled")}
        </p>
      )}
    </div>
  );
}
