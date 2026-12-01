'use client';

import { Button } from '@/components/ui/button';
import { Eye } from 'lucide-react';

const days = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

interface ChartActivityProps {
  data: number[];
  onViewContents?: () => void;
}

export function ChartActivity({ data, onViewContents }: ChartActivityProps) {
  const maxValue = Math.max(...data, 1); 
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Atividade da semana</h2>
          <p className="mt-1 text-xs text-muted-foreground">Quantidade de conteúdos publicados ou agendados por dia</p>
        </div>
        <Button variant="outline" size="sm" className="gap-2" onClick={onViewContents}>
          <Eye size={16} />
          Ver conteúdos
        </Button>
      </div>

      {/* Chart */}
      <div className="flex items-end justify-between gap-2 h-48">
        {days.map((day, index) => {
          const height = (data[index] / maxValue) * 100;
          return (
            <div key={day} className="flex h-full flex-1 flex-col items-center gap-2">
              <div className="flex w-full flex-1 items-end">
                <div
                  className="w-full rounded-t-lg bg-petrol transition-opacity hover:cursor-pointer hover:opacity-80"
                  style={{ height: `${height}%` }}
                  title={`${day}: ${data[index]}`}
                />
              </div>
              <span className="text-xs font-medium text-muted-foreground">{day}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
