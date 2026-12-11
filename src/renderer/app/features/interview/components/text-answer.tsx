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
        className="field-sizing-content max-h-[55vh] min-h-48 resize-none rounded-lg border border-input bg-card px-4 py-3 leading-relaxed focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
      />
      <p
        id={`${inputId}-hint`}
        className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground"
      >
        <span>{t("typing.answerTip")}</span>
        {pasteBlocked && <span role="status">{t("code.pasteDisabled")}</span>}
        <span className="tabular-nums">
          {t("typing.characters", { count: value.length, max: TEXT_ANSWER_MAX })}
        </span>
      </p>
    </div>
  );
}
