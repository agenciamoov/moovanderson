'use client';

import { useState } from 'react';
import { Sidebar } from '@/components/sidebar';
import { HomeOverview } from '@/components/home-overview';
import { CampaignsTable } from '@/components/campaigns-table';
import { FunnelAnalysisPage } from '@/components/funnel/funnel-analysis';
import { ActionPlanPage } from '@/components/funnel/action-plan';
import { useTenant } from '@/components/tenant-provider';
import { PeriodProvider } from '@/components/period-provider';

export default function Dashboard() {
  const tenant = useTenant();
  const [activeSection, setActiveSection] = useState('inicio');

  return (
    <PeriodProvider>
      <div className={`app-shell profile-${tenant.id} flex min-h-screen bg-background`}>
        <Sidebar onNavigate={setActiveSection} activeSection={activeSection} />

        <main className="min-w-0 flex-1 overflow-auto">
          {activeSection === 'inicio' ? <div key="inicio" className="mv-page"><HomeOverview onNavigate={setActiveSection} /></div> : null}
          {activeSection === 'dashboard' ? <div key="dashboard" className="mv-page"><FunnelAnalysisPage /></div> : null}
          {activeSection === 'campanhas' ? <div key="campanhas" className="mv-page"><CampaignsTable profile={tenant.id} /></div> : null}
          {activeSection === 'tarefas' ? <div key="tarefas" className="mv-page"><ActionPlanPage /></div> : null}
        </main>
      </div>
    </PeriodProvider>
  );
}
