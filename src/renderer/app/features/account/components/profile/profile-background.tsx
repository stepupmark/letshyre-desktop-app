import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { durationOf } from "../../lib/format";
import { Chips, Section } from "./profile-parts";

export function ProfileBackground({ profile }: { profile: CandidateProfile }) {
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
