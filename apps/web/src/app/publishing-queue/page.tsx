import { PageContainer } from "@/components/layout/page-container";
import { EmptyState } from "@/components/states/module-states";

export default function PublishingQueuePage() {
  return (
    <PageContainer
      title="Publishing Queue"
      description="Idempotent job tracking, retry history, and compliant TikTok publishing logs."
      badge="Sprint 6 Target"
    >
      <EmptyState
        title="Publishing Adapter Gated"
        description="Placeholder view. Real TikTok publishing is disabled in Sprint 0 until official API audit and eligibility verification are complete."
      />
    </PageContainer>
  );
}
