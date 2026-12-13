import { PageContainer } from "@/components/layout/page-container";
import { EmptyState } from "@/components/states/module-states";

export default function ContentLibraryPage() {
  return (
    <PageContainer
      title="Content Library"
      description="Review generated scripts, FFmpeg template renders, and QC approvals."
      badge="Sprint 3 Target"
    >
      <EmptyState
        title="No Content Assets Yet"
        description="Placeholder view. Content lifecycle states (IDEA → QC_PENDING → APPROVED → PUBLISHED) are modeled in PostgreSQL and will be populated starting in Sprint 2–3."
      />
    </PageContainer>
  );
}
