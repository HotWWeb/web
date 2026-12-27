import { TimelineExplorer } from "@/components/TimelineExplorer";
import { loadTimeline } from "@/timeline/load";

export default function Home() {
  return <TimelineExplorer data={loadTimeline()} />;
}
