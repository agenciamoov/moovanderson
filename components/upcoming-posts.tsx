'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { getDeletedContent } from '@/lib/content-sync';
import { getUpcomingEntries, formatShortDate } from '@/lib/dashboard-content';
import { Film, ImageIcon, BookOpen, PartyPopper } from 'lucide-react';

const iconByType: Record<string, React.ReactNode> = {
  Reels: <Film size={16} />,
  Vídeo: <Film size={16} />,
  Carrossel: <ImageIcon size={16} />,
  Post: <ImageIcon size={16} />,
  'Post + Stories': <ImageIcon size={16} />,
  Stories: <BookOpen size={16} />,
  Arte: <BookOpen size={16} />,
};

export function UpcomingPosts({ profile = 'guilherme' }: { profile?: 'guilherme' }) {
  const [deleted, setDeleted] = useState<Set<string>>(new Set());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const refresh = () => setDeleted(new Set(getDeletedContent(profile)));
    refresh();
    window.addEventListener('dashboard-data-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('dashboard-data-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [profile]);

  const upcomingPosts = (mounted ? getUpcomingEntries(profile) : []).filter((post) => !deleted.has(post.title));

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4">Próximas Datas Comemorativas</h2>

      <div className="space-y-2">
        {upcomingPosts.length === 0 && (
          <p className="px-3 py-2 text-sm text-muted-foreground">Nenhuma publicação agendada.</p>
        )}
        {upcomingPosts.map((post) => (
          <Button
            key={`${post.title}-${post.date.toISOString()}`}
            variant="ghost"
            className={`w-full justify-between px-3 py-2 h-auto ${post.commemorative ? 'bg-orange-soft/60' : ''}`}
          >
            <div className="flex items-center gap-3 flex-1 text-left">
              <span className={`flex h-8 w-8 items-center justify-center rounded-md ${post.commemorative ? 'bg-orange-soft text-orange-ink' : 'bg-muted text-foreground'}`}>
                {post.commemorative ? <PartyPopper size={16} /> : (iconByType[post.type] ?? <ImageIcon size={16} />)}
              </span>
              <span>
                <p className="font-medium text-sm text-foreground">{post.title}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {post.commemorative ? 'Data comemorativa' : post.type} · {formatShortDate(post.date)}
                </p>
              </span>
            </div>
          </Button>
        ))}
      </div>
    </div>
  );
}
