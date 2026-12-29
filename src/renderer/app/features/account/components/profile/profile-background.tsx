import {
  Award,
  BriefcaseBusiness,
  FileText,
  FolderGit2,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CandidateProfile } from "@shared/profile/profile.schema";
import { LineTabs } from "@/components/line-tabs";
import { Panel } from "@/components/panel";
import {
  AwardList,
  DocumentList,
  JobList,
  ProjectList,
  SchoolList,
  SkillList,
} from "./background-lists";

export function ProfileBackground({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();
  const { experience, education, skills, projects, certifications, documents } = profile;
  const tabs = [
    {
      key: "experience",
      label: t("profilePage.work"),
      icon: BriefcaseBusiness,
      count: experience.length,
      content: <JobList jobs={experience} />,
    },
    {
      key: "education",
      label: t("profilePage.education"),
      icon: GraduationCap,
      count: education.length,
      content: <SchoolList schools={education} />,
    },
    {
      key: "skills",
      label: t("profilePage.skills"),
      icon: Sparkles,
      count: skills.length,
      content: <SkillList skills={skills} />,
    },
    {
      key: "projects",
      label: t("profilePage.projects"),
      icon: FolderGit2,
      count: projects.length,
      content: <ProjectList projects={projects} />,
    },
    {
      key: "certifications",
      label: t("profilePage.certifications"),
      icon: Award,
      count: certifications.length,
      content: <AwardList awards={certifications} />,
    },
    {
      key: "documents",
      label: t("profilePage.documents"),
      icon: FileText,
      count: documents.length,
      content: <DocumentList documents={documents} />,
    },
  ].filter((tab) => tab.count > 0);

  if (tabs.length === 0) {
    return (
      <Panel className="p-6 text-sm text-muted-foreground">
        {t("profilePage.emptyBackground")}
      </Panel>
    );
  }
  return <LineTabs label={t("profilePage.background")} tabs={tabs} />;
}
