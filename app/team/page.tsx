import { PeaceNetProvider } from '@/components/peacenet-provider';
import { PeaceNetWorkspace } from '@/components/peacenet-workspace';
import { WorkspaceErrorBoundary } from '@/components/ui/primitives';

export default function PeaceNetTeamRoutePage() {
  return (
    <WorkspaceErrorBoundary>
      <PeaceNetProvider>
        <PeaceNetWorkspace initialSection="team" />
      </PeaceNetProvider>
    </WorkspaceErrorBoundary>
  );
}
