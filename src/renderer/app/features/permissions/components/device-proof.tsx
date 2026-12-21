import type { RefObject } from "react";

export function CameraProof({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  return (
    <span className="relative block h-9.5 w-14 overflow-hidden rounded-sm border bg-interview-panel">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        onPlaying={(event) => {
          event.currentTarget.dataset.playing = "";
        }}
        className="size-full -scale-x-100 object-cover opacity-0 transition-opacity duration-(--duration-slow) data-playing:opacity-100"
      />
      <span
        aria-hidden
        className="absolute end-1.5 top-1.5 size-1.5 animate-led rounded-full bg-on-media"
      />
    </span>
  );
}
