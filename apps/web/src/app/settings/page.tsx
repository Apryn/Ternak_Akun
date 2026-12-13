import { PageContainer } from "@/components/layout/page-container";
import { EmptyState } from "@/components/states/module-states";

export default function SettingsPage() {
  return (
    <PageContainer
      title="Settings"
      description="RBAC roles, workspace configuration, and audit log preferences."
      badge="Sprint 1 Target"
    >
      <EmptyState
        title="Workspace Settings & RBAC"
        description="Placeholder view. Authentication, role management, and secret-free configuration views will be activated in Sprint 1."
      />
    </PageContainer>
  );
}
