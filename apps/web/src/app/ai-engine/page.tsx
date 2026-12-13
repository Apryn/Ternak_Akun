import { PageContainer } from "@/components/layout/page-container";
import { EmptyState } from "@/components/states/module-states";

export default function AiEnginePage() {
  return (
    <PageContainer
      title="AI Content Engine"
      description="Provider-independent topic ideation, script generation, captions, and policy review."
      badge="Sprint 2 Target"
    >
      <EmptyState
        title="AI Provider Interface Configured (Mock Only)"
        description="Placeholder view. Live Gemini API integration is intentionally disabled in Sprint 0 and will be wired to @ternak-akun/ai-engine in Sprint 2."
      />
    </PageContainer>
  );
}
