export function SkillNames({ skills }: { skills: string[] }) {
  return (
    <ul className="flex flex-wrap text-base">
      {skills.map((skill) => (
        <li
          key={skill}
          className="wrap-anywhere not-last:after:mx-2 not-last:after:text-muted-foreground not-last:after:content-['·']"
        >
          {skill}
        </li>
      ))}
    </ul>
  );
}
