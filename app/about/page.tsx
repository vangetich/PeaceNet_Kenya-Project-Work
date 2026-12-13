import { PeaceNetProvider } from '@/components/peacenet-provider';
import { PeaceNetWorkspace } from '@/components/peacenet-workspace';
import { WorkspaceErrorBoundary } from '@/components/ui/primitives';

export default function PeaceNetAboutRoutePage() {
  return (
    <WorkspaceErrorBoundary>
      <PeaceNetProvider>
        <PeaceNetWorkspace initialSection="about" />
      </PeaceNetProvider>
    </WorkspaceErrorBoundary>
  );
}
