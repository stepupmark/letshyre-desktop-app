import { useQuery } from "@tanstack/react-query";
import { Mail, Phone } from "lucide-react";
import type { AuthUser } from "@shared/session/session-machine";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { initials } from "../lib/initials";
import { profilePhotoQuery, profileQuery } from "../queries/profile.queries";
import { AttemptTracker } from "./AttemptTracker";

type ProfileCardProps = { user: AuthUser };

export function ProfileCard({ user }: ProfileCardProps) {
  const profile = useQuery(profileQuery());
  const photo = useQuery({ ...profilePhotoQuery(), enabled: Boolean(profile.data?.photoUrl) });

  // Until the profile arrives (or if it fails) the session's own fields stand in.
  const name = profile.data?.name ?? user.name;
  const email = profile.data?.email ?? user.email;

  return (
    <Card>
      <CardContent className="flex flex-col gap-6 pt-6">
        <div className="flex items-center gap-4">
          <Avatar>
            {photo.data && <AvatarImage src={photo.data} alt={name} />}
            <AvatarFallback>{initials(name)}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="truncate text-lg font-semibold">{name}</p>
            {profile.data?.role && (
              <p className="text-sm text-muted-foreground">{profile.data.role}</p>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Mail aria-hidden className="size-3.5" />
                {email}
              </span>
              {profile.data?.phone && (
                <span className="flex items-center gap-1.5">
                  <Phone aria-hidden className="size-3.5" />
                  {profile.data.phone}
                </span>
              )}
            </div>
          </div>
        </div>
        {profile.data?.attempts && <AttemptTracker attempts={profile.data.attempts} />}
      </CardContent>
    </Card>
  );
}
