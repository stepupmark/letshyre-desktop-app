import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TEXT_ANSWER_MAX } from "@shared/interview/interview.schema";
import { guardedInputProps } from "../lib/guarded-input";

type TextAnswerProps = {
  value: string;
  label: string;
  onChange: (next: string) => void;
  onBlur: () => void;
  errorId?: string | undefined;
};

// A written answer. It grows with the text up to about half the window, then scrolls.
export function TextAnswer({ value, label, onChange, onBlur, errorId }: TextAnswerProps) {
  const { t } = useTranslation("questions");
  const [pasteBlocked, setPasteBlocked] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        maxLength={TEXT_ANSWER_MAX}
        aria-label={label}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        {...guardedInputProps}
        onPaste={(event) => {
          event.preventDefault();
          setPasteBlocked(true);
        }}
        placeholder={t("typing.placeholder")}
        className="field-sizing-content max-h-[55vh] min-h-48 resize-none rounded-lg border border-input bg-card px-4 py-3 leading-relaxed focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
      />
      <p className="flex justify-between gap-4 text-sm text-muted-foreground">
        <span>{t("typing.answerTip")}</span>
        {pasteBlocked && <span role="status">{t("code.pasteDisabled")}</span>}
        <span className="tabular-nums">
          {t("typing.characters", { count: value.length, max: TEXT_ANSWER_MAX })}
        </span>
      </p>
    </div>
  );
}
