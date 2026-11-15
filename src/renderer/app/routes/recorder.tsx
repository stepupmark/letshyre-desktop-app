import { useRecorder } from "@/features/recording";

// The hidden recorder window. It renders nothing.
export default function RecorderRoute() {
  useRecorder();
  return null;
}
