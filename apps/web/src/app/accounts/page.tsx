import { PageContainer } from "@/components/layout/page-container";
import { EmptyState } from "@/components/states/module-states";

export default function AccountsPage() {
  return (
    <PageContainer
      title="Accounts"
      description="Manage 5–20 TikTok accounts, niches, and OAuth eligibility states."
      badge="Sprint 1 Target"
    >
      <EmptyState
        title="Account Registry Ready for Sprint 1"
        description="Placeholder view. Social account CRUD, niche assignment, and OAuth connection workflows will be implemented in Sprint 1 without storing account passwords."
      />
    </PageContainer>
  );
}
