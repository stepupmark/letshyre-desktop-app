import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { SessionStep } from "@shared/session/session-machine";
import { RoomList, Stage, StageLayout } from "@/components/stage";
import { useIdentityStageStore } from "../stores/identity-stage.store";
import { roomAt } from "../lib/setup-steps";
import { StageSlotContext } from "./stage-slot";

type SetupFrameProps = { step: SessionStep; practice: boolean; children: ReactNode };

export function SetupFrame({ step, practice, children }: SetupFrameProps) {
  const { t } = useTranslation();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const identityStage = useIdentityStageStore((state) => state.stage);
  const room = roomAt(step, identityStage).map((item) => ({ ...item, label: t(item.label) }));
  const current = room.findIndex((item) => item.state === "current");

  return (
    <main data-setup>
      <StageLayout
        split="setup"
        stage={
          <Stage className="flex flex-col gap-3 px-5 py-4 sm:px-8 md:not-cramped:sticky md:not-cramped:top-0 md:not-cramped:h-dvh md:not-cramped:gap-6 md:not-cramped:overflow-y-auto md:not-cramped:p-8 md:not-cramped:short:gap-4 md:not-cramped:short:p-6">
            {practice && (
              <p className="text-sm text-muted-foreground">
                <strong className="me-1.5 font-semibold text-brand-text">
                  {t("practice.badge")}
                </strong>
                {t("practice.setupNote")}
              </p>
            )}
            {current >= 0 && (
              <p className="text-sm font-medium md:not-cramped:sr-only">
                <span className="font-figures text-brand-text">
                  {t("flowSteps.count", { number: current + 1, total: room.length })}
                </span>
                <span className="sr-only">, </span>
                <span className="ms-2">{room[current]?.label}</span>
              </p>
            )}
            <div
              ref={setSlot}
              className="flex min-h-0 flex-col items-center justify-center empty:hidden md:not-cramped:flex-1 md:not-cramped:empty:flex"
            />
            <RoomList items={room} className="hidden md:not-cramped:flex" />
          </Stage>
        }
      >
        <StageSlotContext value={slot}>
          <div className="flex min-w-0 flex-col">
            <div className="mx-auto flex w-full max-w-setup flex-1 flex-col px-5 py-7 sm:px-8 sm:py-9 lg:px-10 short:py-6 cramped:py-3">
              {children}
            </div>
          </div>
        </StageSlotContext>
      </StageLayout>
    </main>
  );
}
