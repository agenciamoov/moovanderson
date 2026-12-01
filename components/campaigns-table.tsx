'use client';

import { CampaignsWorkspace } from '@/components/campaigns-workspace';

export function CampaignsTable({ profile = 'guilherme' }: { profile?: 'guilherme' }) {
  return <CampaignsWorkspace profile={profile} />;
}
