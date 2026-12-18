import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { TEXT_ANSWER_MAX } from "@shared/interview/interview.schema";
import { guardedInputProps } from "../lib/guarded-input";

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
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-semibold">
        {t("typing.answerLabel", { defaultValue: "Your written answer" })}
      </label>
      <textarea
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        maxLength={TEXT_ANSWER_MAX}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId ? `${inputId}-hint ${errorId}` : `${inputId}-hint`}
        {...guardedInputProps}
        onPaste={(event) => {
          event.preventDefault();
          setPasteBlocked(true);
        }}
        placeholder={t("typing.placeholder")}
        className="field-sizing-content max-h-[55vh] min-h-56 resize-none rounded-lg border border-input bg-muted/40 px-4 py-3 leading-relaxed transition-colors duration-(--duration-fast) placeholder:text-faint-foreground focus-visible:border-primary focus-visible:bg-card focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
      />
      <p
        id={`${inputId}-hint`}
        className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground"
      >
        <span>{t("typing.answerTip")}</span>
        {pasteBlocked && <span role="status">{t("code.pasteDisabled")}</span>}
        <span className="flex gap-3 tabular-nums">
          <span>{t("typing.words", { count: words })}</span>
          <span aria-hidden>·</span>
          <span>{t("typing.characters", { count: value.length, max: TEXT_ANSWER_MAX })}</span>
        </span>
      </p>
    </div>
  );
}
