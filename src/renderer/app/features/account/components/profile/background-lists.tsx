import {
  Award,
  BriefcaseBusiness,
  CalendarDays,
  FileText,
  FolderGit2,
  GraduationCap,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { IconTile } from "@/components/icon-tile";
import { durationOf } from "../../lib/format";

type EntryProps = {
  icon: LucideIcon;
  title: string;
  subtitle?: string | null;
  when?: string | null;
  timeline?: boolean;
  children?: ReactNode;
};

function Entry({ icon, title, subtitle, when, timeline, children }: EntryProps) {
  return (
    <li className="group/entry relative flex gap-4 pb-7 last:pb-0">
      {timeline && (
        <span
          aria-hidden
          className="absolute start-5.5 top-13 bottom-1.5 w-px bg-border group-last/entry:hidden"
        />
      )}
      <IconTile icon={icon} tone="brand" className="size-11 rounded-xl border border-brand/20" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="font-semibold wrap-anywhere">{title}</p>
        {subtitle && <p className="text-sm font-medium text-brand-text">{subtitle}</p>}
        {when && (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays aria-hidden className="size-3.5 shrink-0" />
            {when}
          </p>
        )}
        {children && (
          <p dir="auto" className="mt-1.5 max-w-prose text-sm text-muted-foreground">
            {children}
          </p>
        )}
      </div>
    </li>
  );
}

export function JobList({ jobs }: { jobs: CandidateProfile["experience"] }) {
  return (
    <ol>
      {jobs.map((job, index) => (
        <Entry
          key={index}
          timeline
          icon={BriefcaseBusiness}
          title={job.role ?? job.company ?? ""}
          subtitle={job.role ? job.company : null}
          when={durationOf(job.duration)}
        >
          {job.description}
        </Entry>
      ))}
    </ol>
  );
}

export function SchoolList({ schools }: { schools: CandidateProfile["education"] }) {
  return (
    <ol>
      {schools.map((school, index) => (
        <Entry
          key={index}
          timeline
          icon={GraduationCap}
          title={school.institution ?? school.degree ?? ""}
          subtitle={school.institution ? school.degree : null}
          when={durationOf(school.duration)}
        />
      ))}
    </ol>
  );
}

export function ProjectList({ projects }: { projects: CandidateProfile["projects"] }) {
  const { t } = useTranslation();
  return (
    <ul>
      {projects.map((project, index) => (
        <Entry key={index} icon={FolderGit2} title={project.title ?? t("profilePage.untitled")}>
          {project.description}
        </Entry>
      ))}
    </ul>
  );
}

export function AwardList({ awards }: { awards: CandidateProfile["certifications"] }) {
  return (
    <ul>
      {awards.map((award, index) => (
        <Entry key={index} icon={Award} title={award.title} subtitle={award.issuer} />
      ))}
    </ul>
  );
}

export function SkillList({ skills }: { skills: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {skills.map((skill) => (
        <li key={skill} className="rounded-lg border px-3 py-1.5 text-sm font-medium">
          {skill}
        </li>
      ))}
    </ul>
  );
}

export function DocumentList({ documents }: { documents: CandidateProfile["documents"] }) {
  const { t } = useTranslation();
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        {documents.map((key) => (
          <li
            key={key}
            className="flex items-center gap-3 rounded-lg border p-3 text-sm font-medium"
          >
            <IconTile icon={FileText} tone="brand" className="size-9 [&_svg]:size-4" />
            {t(`profilePage.document.${key}`)}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted-foreground">{t("profilePage.documentsNote")}</p>
    </>
  );
}
