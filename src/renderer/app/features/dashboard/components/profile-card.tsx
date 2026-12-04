import { useQuery } from "@tanstack/react-query";
import { Mail, Phone } from "lucide-react";
import type { AuthUser } from "@shared/session/session-machine";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "../lib/initials";
import { profilePhotoQuery, profileQuery } from "@/features/profile";

type ProfileCardProps = { user: AuthUser };

export function ProfileCard({ user }: ProfileCardProps) {
  const profile = useQuery(profileQuery());
  const photo = useQuery({ ...profilePhotoQuery(), enabled: Boolean(profile.data?.photoUrl) });

  // Until the profile arrives (or if it fails) the session's own fields stand in.
  const name = profile.data?.name ?? user.name;
  const email = profile.data?.email ?? user.email;
  const phone = profile.data?.phone;

  return (
    <section aria-label={name} className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <div className="flex items-center gap-3">
        <Avatar className="size-12">
          {photo.data && (
            <AvatarImage
              src={photo.data}
              alt=""
              className="animate-in duration-(--duration-slow) ease-out fade-in-0"
            />
          )}
          <AvatarFallback className="text-base">{initials(name)}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="truncate font-semibold" title={name}>
            {name}
          </p>
          {profile.data?.role && (
            <p className="truncate text-sm text-muted-foreground" title={profile.data.role}>
              {profile.data.role}
            </p>
          )}
        </div>
      </div>
      <ul className="flex flex-col gap-2 border-t pt-4 text-sm text-muted-foreground">
        <li className="flex min-w-0 items-center gap-2">
          <Mail aria-hidden className="size-4 shrink-0" />
          <span className="truncate" title={email}>
            {email}
          </span>
        </li>
        {phone && (
          <li className="flex min-w-0 items-center gap-2">
            <Phone aria-hidden className="size-4 shrink-0" />
            <span className="truncate tabular-nums">{phone}</span>
          </li>
        )}
      </ul>
    </section>
  );
}
