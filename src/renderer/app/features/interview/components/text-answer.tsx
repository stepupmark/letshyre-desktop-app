import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { TEXT_ANSWER_MAX } from "@shared/interview/interview.schema";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/cn";
import { guardedInputProps } from "../lib/guarded-input";
import { WORD_LIMIT, countWords, wordsOver } from "../lib/word-limit";

type TextAnswerProps = {
  value: string;
  onChange: (next: string) => void;
  onBlur: () => void;
  errorId?: string | undefined;
};

// Typing past the limit is allowed; only moving on waits for a shorter answer.
export function TextAnswer({ value, onChange, onBlur, errorId }: TextAnswerProps) {
  const { t } = useTranslation("questions");
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const inputId = useId();
  const countId = useId();
  const over = wordsOver(value);
  const count = { count: countWords(value), max: WORD_LIMIT };
  return (
    <div className="flex flex-col gap-2.5">
      <label htmlFor={inputId} className="sr-only">
        {t("typing.answerLabel")}
      </label>
      <Textarea
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        maxLength={TEXT_ANSWER_MAX}
        aria-invalid={errorId || over > 0 ? true : undefined}
        aria-describedby={errorId ? `${countId} ${errorId}` : countId}
        {...guardedInputProps}
        onPaste={(event) => {
          event.preventDefault();
          setPasteBlocked(true);
        }}
        placeholder={t("typing.placeholder")}
        className="max-h-[45dvh] min-h-43 resize-none rounded-xl bg-card px-5 py-4 text-base leading-7 placeholder:text-faint-foreground md:text-base"
      />
      <p
        id={countId}
        role={over > 0 ? "status" : undefined}
        className={cn(
          "font-figures text-sm",
          over > 0 ? "font-medium text-destructive" : "text-muted-foreground",
        )}
      >
        {over > 0 ? t("typing.wordsOver", { ...count, over }) : t("typing.words", count)}
      </p>
      {pasteBlocked && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("code.pasteDisabled")}
        </p>
      )}
    </div>
  );
}
