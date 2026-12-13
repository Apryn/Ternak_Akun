import { PageContainer } from "@/components/layout/page-container";
import { EmptyState } from "@/components/states/module-states";

export default function AnalyticsPage() {
  return (
    <PageContainer
      title="Analytics"
      description="Cross-account performance telemetry and content pillar attribution."
      badge="Sprint 7 Target"
    >
      <EmptyState
        title="Analytics Ingestion Scheduled for Sprint 7"
        description="Placeholder view. No fabricated performance metrics are displayed in Sprint 0."
      />
    </PageContainer>
  );
}
