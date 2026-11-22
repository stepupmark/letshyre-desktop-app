import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, BriefcaseBusiness, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { profilePhotoQuery, profileQuery } from "@/features/profile";
import { dateOf, durationOf, lakhsOf } from "../lib/format";
import { Block, LoadFailed } from "./PageState";
import { Fill, useFirstTime } from "@/components/ui/motion";
import { PageTitle } from "@/components/ui/page-title";

// Above this the meter turns into noise; the sentence alone says it.
const MAX_SEGMENTS = 10;

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

// A fact that may be missing; a gap reads "Not given" rather than disappearing.
function Fact({ label, children }: { label: string; children: ReactNode }) {
  const { t } = useTranslation();
  const empty =
    children === null || children === undefined || children === "" || children === false;
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={empty ? "text-sm text-faint-foreground" : "text-sm break-words"}>
        {empty ? t("profilePage.notGiven") : children}
      </dd>
    </div>
  );
}

function Panel({
  title,
  list = "flex flex-col gap-3.5",
  children,
}: {
  title: string;
  list?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-t pt-5 first:border-t-0 first:pt-0">
      <h2 className="text-sm font-semibold">{title}</h2>
      <dl className={list}>{children}</dl>
    </section>
  );
}

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li key={item} className="rounded-md border bg-card px-2.5 py-1 text-sm">
          {item}
        </li>
      ))}
    </ul>
  );
}

function Header({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const photo = useQuery({ ...profilePhotoQuery(), enabled: Boolean(profile.photoUrl) });
  const latest = profile.experience[0];
  const headline =
    profile.role ?? ([latest?.role, latest?.company].filter(Boolean).join(", ") || null);
  const years =
    profile.years === null
      ? null
      : profile.years === 0
        ? t("profilePage.fresher")
        : t("profilePage.years", { count: Math.round(profile.years * 10) / 10 });

  return (
    <header className="flex flex-wrap items-center gap-x-10 gap-y-6">
      <div className="flex min-w-0 items-center gap-5">
        <Avatar className="size-20 ring-1 ring-border">
          {photo.data && (
            <AvatarImage
              src={photo.data}
              alt=""
              className="animate-in duration-(--duration-base) ease-out fade-in-0"
            />
          )}
          <AvatarFallback className="text-2xl">{initialsOf(profile.name)}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <PageTitle size="page">{profile.name}</PageTitle>
            {profile.verified && (
              <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                <BadgeCheck aria-hidden className="size-4" />
                {t("profilePage.verified")}
              </span>
            )}
          </div>
          {headline && <p className="text-muted-foreground">{headline}</p>}
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
            {profile.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden className="size-4" />
                {profile.location}
              </span>
            )}
            {years && (
              <span className="inline-flex items-center gap-1.5">
                <BriefcaseBusiness aria-hidden className="size-4" />
                {years}
              </span>
            )}
          </p>
        </div>
      </div>
    </header>
  );
}

function Background({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const empty =
    profile.experience.length +
      profile.education.length +
      profile.projects.length +
      profile.skills.length +
      profile.certifications.length ===
    0;
  if (empty)
    return <p className="text-sm text-muted-foreground">{t("profilePage.emptyBackground")}</p>;

  return (
    <div className="flex flex-col gap-10">
      {profile.experience.length > 0 && (
        <Section title={t("profilePage.experience")}>
          {/* A timeline: the most recent role first. */}
          <ol className="flex flex-col">
            {profile.experience.map((job, i) => (
              <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
                <span aria-hidden className="relative flex w-3 justify-center">
                  <span className="mt-1.5 size-2.5 rounded-full border-2 border-primary bg-card" />
                  {i < profile.experience.length - 1 && (
                    <span className="absolute top-5 bottom-[-0.375rem] w-px bg-border" />
                  )}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="font-medium">{job.role ?? job.company}</p>
                  <p className="text-sm text-muted-foreground">
                    {[job.role ? job.company : null, durationOf(job.duration)]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  {job.description && (
                    <p className="max-w-[62ch] text-sm text-pretty">{job.description}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </Section>
      )}
      {profile.education.length > 0 && (
        <Section title={t("profilePage.education")}>
          <ul className="flex flex-col gap-4">
            {profile.education.map((school, i) => (
              <li key={i} className="flex flex-col gap-0.5">
                <p className="font-medium">{school.degree ?? school.institution}</p>
                <p className="text-sm text-muted-foreground">
                  {[school.degree ? school.institution : null, school.duration]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {profile.projects.length > 0 && (
        <Section title={t("profilePage.projects")}>
          <ul className="flex flex-col gap-4">
            {profile.projects.map((project, i) => (
              <li key={i} className="flex flex-col gap-0.5">
                <p className="font-medium">{project.title ?? t("profilePage.untitled")}</p>
                {project.description && (
                  <p className="max-w-[62ch] text-sm text-pretty text-muted-foreground">
                    {project.description}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {profile.skills.length > 0 && (
        <Section title={t("profilePage.skills")}>
          <Chips items={profile.skills} />
        </Section>
      )}
      {profile.certifications.length > 0 && (
        <Section title={t("profilePage.certifications")}>
          <Chips items={profile.certifications} />
        </Section>
      )}
    </div>
  );
}

// Interviews used and left, first in the side panel with the other facts about the account.
function Interviews({ attempts }: { attempts: NonNullable<CandidateProfile["attempts"]> }) {
  const { t } = useTranslation();
  const first = useFirstTime("profile-attempts");
  return (
    <section className="flex flex-col gap-3 border-t pt-5 first:border-t-0 first:pt-0">
      <h2 className="text-sm font-semibold">{t("profilePage.interviews")}</h2>
      {attempts.max <= MAX_SEGMENTS && (
        <div aria-hidden className="flex gap-1">
          {Array.from({ length: attempts.max }, (_, i) => (
            <Fill
              key={i}
              amount={i < attempts.used ? 1 : 0}
              play={first}
              delay={0.2 + i * 0.06}
              className="h-1.5 flex-1 rounded-full bg-muted"
              fillClassName="bg-primary"
            />
          ))}
        </div>
      )}
      <p className="text-sm tabular-nums">
        {t("account.attempts", { used: attempts.used, max: attempts.max })}
        <span className="text-muted-foreground">
          {", "}
          {t("profilePage.left", { count: attempts.remaining })}
        </span>
      </p>
    </section>
  );
}

function Loaded({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const pay = (n: number | null) =>
    n === null ? null : t("profilePage.lpa", { value: lakhsOf(n) });

  return (
    <article className="flex flex-col gap-8">
      <Header profile={profile} />
      <p className="max-w-[70ch] text-sm text-pretty text-muted-foreground">
        {t("profilePage.fromResume")} {t("profilePage.editOnWeb")}
      </p>
      <div className="grid gap-10 border-t pt-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-14">
        <Background profile={profile} />
        <aside className="flex flex-col gap-5 self-start rounded-xl border bg-card p-6">
          {profile.attempts && <Interviews attempts={profile.attempts} />}
          <Panel title={t("profilePage.pay")} list="grid grid-cols-3 gap-3">
            <Fact label={t("profilePage.currentPay")}>{pay(profile.pay.current)}</Fact>
            <Fact label={t("profilePage.expectedPay")}>{pay(profile.pay.expected)}</Fact>
            <Fact label={t("profilePage.desiredPay")}>{pay(profile.pay.desired)}</Fact>
          </Panel>
          <Panel title={t("profilePage.contact")}>
            <Fact label={t("profilePage.email")}>{profile.email}</Fact>
            <Fact label={t("profilePage.phone")}>
              {profile.phone && <span dir="ltr">{profile.phone}</span>}
            </Fact>
            <Fact label={t("profilePage.address")}>{profile.address}</Fact>
          </Panel>
          <Panel title={t("profilePage.work")}>
            <Fact label={t("profilePage.company")}>{profile.company}</Fact>
            <Fact label={t("profilePage.lastDay")}>{dateOf(profile.lastDay)}</Fact>
          </Panel>
          <Panel title={t("profilePage.preferences")}>
            <Fact label={t("profilePage.industry")}>{profile.industry}</Fact>
            <Fact label={t("profilePage.places")}>
              {profile.places.length > 0 && profile.places.join(", ")}
            </Fact>
          </Panel>
        </aside>
      </div>
    </article>
  );
}

export function ProfileScreen() {
  const query = useQuery(profileQuery());
  if (query.data) return <Loaded profile={query.data} />;
  if (query.isError) {
    return <LoadFailed onRetry={() => void query.refetch()} retrying={query.isRefetching} />;
  }
  return (
    <div className="flex flex-col gap-8">
      <Block className="h-24" />
      <Block className="h-80" />
    </div>
  );
}
