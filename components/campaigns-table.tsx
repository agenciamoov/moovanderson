'use client';

import { CampaignsWorkspace } from '@/components/campaigns-workspace';

export function CampaignsTable({ profile = 'anderson' }: { profile?: 'anderson' }) {
  return <CampaignsWorkspace profile={profile} />;
}
