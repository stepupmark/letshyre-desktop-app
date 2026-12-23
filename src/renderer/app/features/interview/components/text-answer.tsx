import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { TEXT_ANSWER_MAX } from "@shared/interview/interview.schema";
import { Textarea } from "@/components/ui/textarea";
import { guardedInputProps } from "../lib/guarded-input";

type TextAnswerProps = {
  value: string;
  onChange: (next: string) => void;
  onBlur: () => void;
  countId: string;
  errorId?: string | undefined;
};

// Takes the height the question leaves, and scrolls inside rather than pushing the page.
export function TextAnswer({ value, onChange, onBlur, countId, errorId }: TextAnswerProps) {
  const { t } = useTranslation("questions");
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const inputId = useId();
  return (
    <div className="flex max-w-prose flex-1 flex-col gap-2 text-reading">
      <label htmlFor={inputId} className="sr-only">
        {t("typing.answerLabel", { defaultValue: "Your written answer" })}
      </label>
      <Textarea
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        maxLength={TEXT_ANSWER_MAX}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId ? `${countId} ${errorId}` : countId}
        {...guardedInputProps}
        onPaste={(event) => {
          event.preventDefault();
          setPasteBlocked(true);
        }}
        placeholder={t("typing.placeholder")}
        className="field-sizing-fixed min-h-52 flex-1 resize-none rounded-xl bg-card px-5 py-4 text-reading placeholder:text-faint-foreground md:text-reading"
      />
      {pasteBlocked && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("code.pasteDisabled")}
        </p>
      )}
    </div>
  );
}

export function TextCount({ id, value }: { id: string; value: string }) {
  const { t } = useTranslation("questions");
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  return (
    <p id={id} className="flex gap-4 font-figures text-muted-foreground">
      <span>{t("typing.words", { count: words })}</span>
      <span>{t("typing.characters", { count: value.length, max: TEXT_ANSWER_MAX })}</span>
    </p>
  );
}
