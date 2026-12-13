import { PageContainer } from "@/components/layout/page-container";
import { EmptyState } from "@/components/states/module-states";

export default function SchedulerPage() {
  return (
    <PageContainer
      title="Scheduler"
      description="Automated multi-account posting schedules and cadence controls."
      badge="Sprint 5 Target"
    >
      <EmptyState
        title="Scheduling Queue Standby"
        description="Placeholder view. The content-scheduling BullMQ queue is initialized; calendar slots and automated dispatch rules will be built in Sprint 5."
      />
    </PageContainer>
  );
}
