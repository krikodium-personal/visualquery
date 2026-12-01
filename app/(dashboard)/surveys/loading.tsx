import { EditorSkeleton } from "@/components/loading/PageSkeletons";

// Shown while the survey (and its editor frame) loads when coming from another section.
export default function Loading() {
  return <EditorSkeleton />;
}
