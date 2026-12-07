import { useQuery } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { profilePhotoQuery, profileQuery } from "@/features/profile";
import { cn } from "@/lib/cn";
import { initialsOf } from "../lib/format";

export function CandidateAvatar({ name, className }: { name: string; className?: string }) {
  const profile = useQuery(profileQuery());
  const photo = useQuery({ ...profilePhotoQuery(), enabled: Boolean(profile.data?.photoUrl) });

  return (
    <Avatar className={cn("bg-card", className)}>
      {photo.data && (
        <AvatarImage
          src={photo.data}
          alt=""
          className="animate-in duration-(--duration-slow) ease-out fade-in-0"
        />
      )}
      <AvatarFallback className="bg-brand-muted font-medium text-brand-text">
        {initialsOf(name)}
      </AvatarFallback>
    </Avatar>
  );
}
