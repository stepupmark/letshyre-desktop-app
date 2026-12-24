import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { durationOf } from "../../lib/format";
import { Chips, Section } from "./profile-parts";

const joined = (...parts: (string | null)[]) => parts.filter(Boolean).join(", ");

function Entry({ title, meta, children }: { title: string; meta?: string; children?: ReactNode }) {
  return (
    <li>
      <p className="font-medium">{title}</p>
      {meta && <p className="text-sm text-muted-foreground">{meta}</p>}
      {children && <p className="mt-1 max-w-prose text-sm">{children}</p>}
    </li>
  );
}

export function ProfileBackground({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const { experience, education, projects, skills, certifications } = profile;
  if ([experience, education, projects, skills, certifications].every((list) => list.length === 0))
    return <p className="text-sm text-muted-foreground">{t("profilePage.emptyBackground")}</p>;

  return (
    <>
      {experience.length > 0 && (
        <Section title={t("profilePage.experience")}>
          <ol className="flex flex-col gap-5">
            {experience.map((job, i) => (
              <Entry
                key={i}
                title={job.role ?? job.company ?? ""}
                meta={joined(job.role ? job.company : null, durationOf(job.duration))}
              >
                {job.description}
              </Entry>
            ))}
          </ol>
        </Section>
      )}
      {education.length > 0 && (
        <Section title={t("profilePage.education")}>
          <ul className="flex flex-col gap-4">
            {education.map((school, i) => (
              <Entry
                key={i}
                title={school.degree ?? school.institution ?? ""}
                meta={joined(school.degree ? school.institution : null, school.duration)}
              />
            ))}
          </ul>
        </Section>
      )}
      {projects.length > 0 && (
        <Section title={t("profilePage.projects")}>
          <ul className="flex flex-col gap-4">
            {projects.map((project, i) => (
              <Entry key={i} title={project.title ?? t("profilePage.untitled")}>
                {project.description}
              </Entry>
            ))}
          </ul>
        </Section>
      )}
      {skills.length > 0 && (
        <Section title={t("profilePage.skills")}>
          <Chips items={skills} />
        </Section>
      )}
      {certifications.length > 0 && (
        <Section title={t("profilePage.certifications")}>
          <Chips items={certifications} />
        </Section>
      )}
    </>
  );
}
