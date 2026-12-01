'use client';

import { useState } from 'react';
import {
  LayoutGrid,
  Filter,
  BarChart3,
  PanelLeftClose,
  PanelLeftOpen,
  ListChecks,
  ExternalLink,
  Contact,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTenant } from '@/components/tenant-provider';

interface NavItem {
  icon: React.ReactNode;
  label: string;
  id: string;
}

const NAV_ITEMS: NavItem[] = [
  { icon: <LayoutGrid size={20} />, label: 'Dashboard', id: 'inicio' },
  { icon: <Filter size={20} />, label: 'Meu funil CRM', id: 'dashboard' },
  { icon: <BarChart3 size={20} />, label: 'Campanhas', id: 'campanhas' },
  { icon: <ListChecks size={20} />, label: 'Tarefas', id: 'tarefas' },
];

const CRM_URL = 'https://moov.crmvirtus.com';

export function Sidebar({
  onNavigate,
  activeSection,
}: {
  onNavigate: (id: string) => void;
  activeSection: string;
}) {
  const [isExpanded, setIsExpanded] = useState(true);
  const tenant = useTenant();

  return (
    <aside
      className={`sticky top-0 hidden h-screen shrink-0 self-start overflow-y-auto md:flex flex-col gap-8 border-r border-border bg-sidebar p-6 transition-all duration-300 ${
        isExpanded ? 'w-64' : 'w-24'
      }`}
    >
      {/* Marca */}
      <div className={`flex items-center gap-3 ${!isExpanded && 'justify-center'}`}>
        <img src="/moov-logo.png" alt="Moov" className="mv-logo h-10 w-auto shrink-0 cursor-pointer invert" />
        {isExpanded && (
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold leading-none tracking-tight text-sidebar-foreground">Moov</p>
            <p className="mt-1 text-xs text-sidebar-foreground/60">Painel de marketing</p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex flex-col gap-2 flex-1">
        {NAV_ITEMS.map((item, index) => (
          <Button
            key={item.id}
            variant={activeSection === item.id ? 'default' : 'ghost'}
            data-active={activeSection === item.id}
            style={{ '--i': index } as React.CSSProperties}
            className={`mv-nav-item justify-start gap-3 ${!isExpanded && 'justify-center px-0'}`}
            onClick={() => onNavigate(item.id)}
            title={isExpanded ? undefined : item.label}
            aria-label={item.label}
          >
            {item.icon}
            {isExpanded && <span>{item.label}</span>}
          </Button>
        ))}

        <a
          href={CRM_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{ '--i': NAV_ITEMS.length } as React.CSSProperties}
          className={cn(
            buttonVariants({ variant: 'ghost' }),
            'mv-nav-item justify-start gap-3',
            !isExpanded && 'justify-center px-0',
          )}
          title={isExpanded ? undefined : 'Meu CRM'}
          aria-label="Meu CRM (abre em nova aba)"
        >
          <Contact size={20} />
          {isExpanded && (
            <>
              <span>Meu CRM</span>
              <ExternalLink size={14} className="ml-auto opacity-60" aria-hidden="true" />
            </>
          )}
        </a>
      </nav>

      {/* Botão de minimizar */}
      <Button
        variant="ghost"
        onClick={() => setIsExpanded(!isExpanded)}
        aria-label={isExpanded ? 'Minimizar barra lateral' : 'Expandir barra lateral'}
        aria-expanded={isExpanded}
        title={isExpanded ? 'Minimizar barra lateral' : 'Expandir barra lateral'}
        className={`mv-nav-item gap-3 border border-sidebar-foreground/15 ${
          isExpanded ? 'justify-start' : 'justify-center px-0'
        }`}
      >
        {isExpanded ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}
        {isExpanded && <span>Minimizar</span>}
      </Button>
    </aside>
  );
}
