import { PageContainer } from "@/components/layout/page-container";
import { EmptyState } from "@/components/states/module-states";

export default function AccountHealthPage() {
  return (
    <PageContainer
      title="Account Health"
      description="OAuth token status, publishing eligibility, and error diagnostics."
      badge="Sprint 7 Target"
    >
      <EmptyState
        title="Account Health Monitoring Standby"
        description="Placeholder view. Token expiration alerts and compliance diagnostics will be activated once OAuth flows are implemented."
      />
    </PageContainer>
  );
}
