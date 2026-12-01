'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowUpRight, BarChart3, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Film, ImagePlus, Megaphone, Pause, Play, Plus, Search, Trash2, Upload, Wallet, X } from 'lucide-react';
import { useTenant } from '@/components/tenant-provider';
import { AudienceManager } from '@/components/audience-manager';
import { BudgetManager } from '@/components/budget-manager';
import { BudgetThermometer } from '@/components/budget-thermometer';
import { Button } from '@/components/ui/button';
import { carryCampaignsForward, getCampaigns, hydrateRemoteCampaigns, normalizeCampaigns, removeCampaign, removeCampaignSeries, saveCampaigns, type CampaignCreative, type CampaignRecord, type WeeklyCampaignMetric } from '@/lib/content-sync';
import { deleteCreativeFiles, MAX_CREATIVES, MAX_CREATIVE_SIZE, uploadCreative } from '@/lib/creative-upload';

type Campaign = CampaignRecord;
type Creative = CampaignCreative;
type PendingCreative = Creative & { file: File };

const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const defaultCampaigns = (): Record<number, Campaign[]> => ({
  7: [{ id: 201, week: 'Semana 1', name: 'Captação de imóveis', value: '520,00', leads: '18', visits: '7', gained: '2' }],
  8: [{ id: 202, week: 'Semana 1', name: 'Apartamento no centro', value: '680,00', leads: '24', visits: '9', gained: '3' }, { id: 203, week: 'Semana 2', name: 'Tour pelo imóvel', value: '450,00', leads: '16', visits: '6', gained: '2' }, { id: 204, week: 'Semana 3', name: 'Dicas para comprar', value: '320,00', leads: '12', visits: '4', gained: '1' }],
});

const parseMoney = (value: string) => Number(value.replaceAll('.', '').replace(',', '.')) || 0;
const formatMoney = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).format(value);
const formatSize = (bytes: number) => bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1_000))} KB` : `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} MB`;

export function CampaignsWorkspace({ profile }: { profile: 'guilherme' }) {
  const tenant = useTenant();
  const [monthlyCampaigns, setMonthlyCampaigns] = useState<Record<number, Campaign[]>>(() => defaultCampaigns());
  const [monthIndex, setMonthIndex] = useState(() => new Date().getMonth());
  const [campaignsReady, setCampaignsReady] = useState(false);
  const carriedMonths = useRef(new Set<number>());
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [campaignName, setCampaignName] = useState('');
  const [campaignObjective, setCampaignObjective] = useState('Geração de leads');
  const [pendingFiles, setPendingFiles] = useState<PendingCreative[]>([]);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const temporaryUrls = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    void hydrateRemoteCampaigns(profile).then((remoteCampaigns) => {
      if (!active) return;
      const savedCampaigns = Object.keys(remoteCampaigns).length > 0 ? remoteCampaigns : getCampaigns(profile);
      if (Object.keys(savedCampaigns).length > 0) {
        setMonthlyCampaigns(savedCampaigns);
        setCampaignsReady(true);
      }
    });
    return () => { active = false; };
  }, [profile]);

  useEffect(() => {
    const refresh = () => setMonthlyCampaigns(getCampaigns(profile));
    window.addEventListener('campaign-data-updated', refresh);
    return () => window.removeEventListener('campaign-data-updated', refresh);
  }, [profile]);

  useEffect(() => {
    if (createOpen && !dialogRef.current?.open) dialogRef.current?.showModal();
    if (!createOpen && dialogRef.current?.open) dialogRef.current.close();
  }, [createOpen]);

  useEffect(() => () => temporaryUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  useEffect(() => {
    if (!campaignsReady || monthIndex <= new Date().getMonth() || carriedMonths.current.has(monthIndex)) return;
    const carried = carryCampaignsForward(monthlyCampaigns, monthIndex);
    carriedMonths.current.add(monthIndex);
    if (carried) {
      setMonthlyCampaigns(normalizeCampaigns(carried));
      saveCampaigns(profile, carried);
    }
  }, [campaignsReady, monthIndex, monthlyCampaigns, profile]);

  const campaigns = monthlyCampaigns[monthIndex] ?? [];
  const filteredCampaigns = campaigns.filter((campaign) => campaign.name.toLowerCase().includes(search.trim().toLowerCase()));
  const selectedCampaign = campaigns.find((campaign) => campaign.id === selectedId) ?? null;
  const totals = useMemo(() => campaigns.reduce((summary, campaign) => ({
    investment: summary.investment + parseMoney(campaign.value),
    leads: summary.leads + (Number(campaign.leads) || 0),
    visits: summary.visits + (Number(campaign.visits ?? '0') || 0),
    conversions: summary.conversions + (Number(campaign.gained) || 0),
  }), { investment: 0, leads: 0, visits: 0, conversions: 0 }), [campaigns]);

  const persistCampaigns = (next: Record<number, Campaign[]>) => {
    setMonthlyCampaigns(normalizeCampaigns(next));
    saveCampaigns(profile, next);
  };

  const updateCampaign = (id: number, updates: Partial<Campaign>) => {
    persistCampaigns({ ...monthlyCampaigns, [monthIndex]: campaigns.map((campaign) => campaign.id === id ? { ...campaign, ...updates } : campaign) });
  };

  const handleFileSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    const validFiles = selectedFiles.filter((file) => file.type.startsWith('image/') || file.type.startsWith('video/'));
    const tooLarge = validFiles.some((file) => file.size > MAX_CREATIVE_SIZE);
    if (selectedFiles.length !== validFiles.length) setUploadError('Escolha apenas imagens ou vídeos.');
    else if (tooLarge) setUploadError('Cada arquivo deve ter até 50 MB.');
    else if (pendingFiles.length + validFiles.length > MAX_CREATIVES) setUploadError('Adicione no máximo 10 criativos por campanha.');
    else {
      setUploadError('');
      setPendingFiles((current) => [...current, ...validFiles.map((file) => {
        const url = URL.createObjectURL(file);
        temporaryUrls.current.add(url);
        return { id: crypto.randomUUID(), name: file.name, url, type: file.type.startsWith('video/') ? 'video' as const : 'image' as const, size: file.size, file };
      })]);
    }
    event.target.value = '';
  };

  const removePendingFile = (id: string) => setPendingFiles((current) => {
    const removed = current.find((file) => file.id === id);
    if (removed) {
      URL.revokeObjectURL(removed.url);
      temporaryUrls.current.delete(removed.url);
    }
    return current.filter((file) => file.id !== id);
  });

  const createCampaign = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = campaignName.trim();
    if (!trimmedName || uploading) return;
    setUploading(true);
    setUploadError('');
    let uploaded: Creative[] = [];
    try {
      uploaded = await Promise.all(pendingFiles.map((pending) => uploadCreative(pending.file)));
    } catch {
      setUploadError('Não foi possível enviar os criativos. Tente novamente.');
      setUploading(false);
      return;
    }
    const id = Date.now();
    const newCampaign: Campaign = {
      id,
      seriesId: String(id),
      week: `Semana ${campaigns.length + 1}`,
      name: trimmedName,
      platform: 'Meta Ads',
      targeting: campaignObjective,
      status: 'active',
      value: '0,00',
      leads: '0',
      visits: '0',
      gained: '0',
      creatives: uploaded,
    };
    persistCampaigns({ ...monthlyCampaigns, [monthIndex]: [...campaigns, newCampaign] });
    pendingFiles.forEach((file) => {
      URL.revokeObjectURL(file.url);
      temporaryUrls.current.delete(file.url);
    });
    setUploading(false);
    setSelectedId(id);
    setPendingFiles([]);
    setCampaignName('');
    setCampaignObjective('Geração de leads');
    setCreateOpen(false);
  };

  const addCreativesToCampaign = async (campaign: Campaign, selectedFiles: File[]) => {
    const validFiles = selectedFiles.filter((file) => file.type.startsWith('image/') || file.type.startsWith('video/'));
    const current = campaign.creatives ?? [];
    if (selectedFiles.length !== validFiles.length) return setUploadError('Escolha apenas imagens ou vídeos.');
    if (validFiles.some((file) => file.size > MAX_CREATIVE_SIZE)) return setUploadError('Cada arquivo deve ter até 50 MB.');
    if (current.length + validFiles.length > MAX_CREATIVES) return setUploadError('Adicione no máximo 10 criativos por campanha.');
    setUploadError('');
    setUploading(true);
    try {
      const uploaded = await Promise.all(validFiles.map(uploadCreative));
      updateCampaign(campaign.id, { creatives: [...current, ...uploaded] });
    } catch {
      setUploadError('Não foi possível enviar os criativos. Tente novamente.');
    } finally {
      setUploading(false);
    }
  };

  const removeCreative = (campaign: Campaign, creative: Creative) => {
    updateCampaign(campaign.id, { creatives: (campaign.creatives ?? []).filter((item) => item.id !== creative.id) });
    const usedElsewhere = Object.values(monthlyCampaigns).flat().some((item) => item.id !== campaign.id && (item.creatives ?? []).some((existing) => existing.url === creative.url));
    if (!usedElsewhere) void deleteCreativeFiles([creative]);
  };

  const deleteCampaign = (campaign: Campaign) => {
    const { next, removed } = removeCampaignSeries(monthlyCampaigns, campaign, monthIndex);
    setMonthlyCampaigns(next);
    if (selectedId === campaign.id) setSelectedId(null);
    const keptUrls = new Set(Object.values(next).flat().flatMap((item) => (item.creatives ?? []).map((creative) => creative.url)));
    void (async () => {
      for (const item of removed) await removeCampaign(profile, item.id, next);
      saveCampaigns(profile, next);
      await deleteCreativeFiles(removed.flatMap((item) => item.creatives ?? []).filter((creative) => !keptUrls.has(creative.url)));
    })();
  };

  const closeCreate = () => {
    pendingFiles.forEach((file) => {
      URL.revokeObjectURL(file.url);
      temporaryUrls.current.delete(file.url);
    });
    setPendingFiles([]);
    setUploadError('');
    setCreateOpen(false);
  };

  const openCreate = () => {
    setUploadError('');
    setCreateOpen(true);
  };

  const changeMonth = (direction: -1 | 1) => {
    setMonthIndex((current) => (current + direction + 12) % 12);
    setSelectedId(null);
  };

  return (
    <section className="flex min-h-full flex-col gap-6 bg-background p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-5 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <button type="button" aria-label="Mês anterior" onClick={() => changeMonth(-1)} className="rounded-md p-1.5 hover:bg-muted"><ChevronLeft className="size-4" /></button>
            <span className="font-medium text-foreground">{months[monthIndex]} 2026</span>
            <button type="button" aria-label="Próximo mês" onClick={() => changeMonth(1)} className="rounded-md p-1.5 hover:bg-muted"><ChevronRight className="size-4" /></button>
            <span className="mx-1 h-4 w-px bg-border" />
            <span>Meta Ads</span>
          </div>
          <div>
            <p className="text-sm font-medium text-primary">Central de anúncios</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground text-balance">Campanhas de {tenant.name}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Organize seus anúncios, criativos e resultados em um só lugar.</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <AudienceManager profile={profile} />
          <BudgetManager profile={profile} />
          <Button size="lg" onClick={openCreate}><Plus data-icon="inline-start" /> Nova campanha</Button>
        </div>
      </header>

      {selectedCampaign ? (
        <CampaignDetail
          campaign={selectedCampaign}
          onBack={() => setSelectedId(null)}
          onUpdate={(updates) => updateCampaign(selectedCampaign.id, updates)}
          onAddCreatives={(files) => addCreativesToCampaign(selectedCampaign, files)}
          onRemoveCreative={(creative) => removeCreative(selectedCampaign, creative)}
          uploading={uploading}
          uploadError={uploadError}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryMetric label="Investimento no mês" value={formatMoney(totals.investment)} footnote={`${campaigns.length} campanhas ativas`} icon={<BarChart3 className="size-4" />} />
            <SummaryMetric label="Chegadas" value={String(totals.leads)} footnote="Leads atribuídos às campanhas" icon={<Megaphone className="size-4" />} />
            <SummaryMetric label="Custo do lead" value={totals.leads > 0 ? formatMoney(totals.investment / totals.leads) : '—'} footnote={totals.leads > 0 ? `${formatMoney(totals.investment)} em ${totals.leads} leads` : 'Sem leads no mês'} icon={<Wallet className="size-4" />} />
            <SummaryMetric label="Conversões" value={String(totals.conversions)} footnote="Leads ganhos" icon={<Check className="size-4" />} />
          </div>

          <BudgetThermometer profile={profile} spent={totals.investment} />

          <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Suas campanhas</h2>
              <p className="mt-1 text-sm text-muted-foreground">{campaigns.length} campanhas em {months[monthIndex].toLowerCase()}</p>
            </div>
            <label className="flex h-10 w-full items-center gap-2 rounded-lg border border-input bg-card px-3 sm:w-72">
              <Search className="size-4 text-muted-foreground" />
              <span className="sr-only">Buscar campanha</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar campanhas..." className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
              {search && <button type="button" aria-label="Limpar busca" onClick={() => setSearch('')}><X className="size-4 text-muted-foreground" /></button>}
            </label>
          </div>

          {filteredCampaigns.length ? (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {filteredCampaigns.map((campaign) => (
                <CampaignCard key={campaign.id} campaign={campaign} creatives={campaign.creatives ?? []} onOpen={() => setSelectedId(campaign.id)} onToggleStatus={() => updateCampaign(campaign.id, { status: campaign.status === 'paused' ? 'active' : 'paused' })} onDelete={() => deleteCampaign(campaign)} />
              ))}
            </div>
          ) : (
            <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground"><Megaphone className="size-5" /></div>
              <h3 className="mt-4 font-semibold text-foreground">{search ? 'Nenhuma campanha encontrada' : 'Comece sua próxima campanha'}</h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{search ? 'Tente outro nome ou limpe sua busca.' : 'Crie uma campanha e anexe os criativos que você está usando nos anúncios da Meta.'}</p>
              {!search && <Button className="mt-5" onClick={openCreate}><Plus data-icon="inline-start" /> Nova campanha</Button>}
            </div>
          )}
        </>
      )}

      <dialog ref={dialogRef} onClose={() => setCreateOpen(false)} onClick={(event) => { if (event.target === dialogRef.current) closeCreate(); }} className="m-auto max-h-[90vh] w-[min(100%-2rem,42rem)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-foreground/40">
        <form onSubmit={createCampaign} className="flex flex-col">
          <div className="flex items-start justify-between border-b border-border p-6">
            <div><p className="text-sm font-medium text-primary">Meta Ads</p><h2 className="mt-1 text-xl font-semibold">Criar campanha</h2><p className="mt-1 text-sm text-muted-foreground">Defina o nome e adicione os criativos do anúncio.</p></div>
            <button type="button" aria-label="Fechar" onClick={closeCreate} className="rounded-md p-2 text-muted-foreground hover:bg-muted"><X className="size-4" /></button>
          </div>
          <div className="flex flex-col gap-5 p-6">
            <label className="flex flex-col gap-2 text-sm font-medium">Nome da campanha
              <input autoFocus required maxLength={120} value={campaignName} onChange={(event) => setCampaignName(event.target.value)} placeholder="Ex.: #01 | Vídeo — Terras Alpha" className="h-11 rounded-lg border border-input bg-background px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">Objetivo
              <select value={campaignObjective} onChange={(event) => setCampaignObjective(event.target.value)} className="h-11 rounded-lg border border-input bg-background px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option>Geração de leads</option><option>Reconhecimento</option><option>Tráfego</option><option>Conversões</option><option>Mensagens</option>
              </select>
            </label>
            <div>
              <div className="mb-2 flex items-center justify-between"><span className="text-sm font-medium">Criativos</span><span className="text-xs text-muted-foreground">Até 10 arquivos · 50 MB cada</span></div>
              <input ref={fileInput} type="file" accept="image/*,video/*" multiple className="sr-only" onChange={handleFileSelection} />
              <button type="button" onClick={() => fileInput.current?.click()} className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-5 text-center transition hover:border-primary/50 hover:bg-muted/60">
                <span className="flex size-9 items-center justify-center rounded-lg bg-background text-primary"><Upload className="size-4" /></span>
                <span className="text-sm font-medium">Selecionar imagens ou vídeos</span>
                <span className="text-xs text-muted-foreground">PNG, JPG, MP4, MOV</span>
              </button>
              {uploadError && createOpen && <p role="alert" className="mt-2 text-sm text-destructive">{uploadError}</p>}
              {pendingFiles.length > 0 && <div className="mt-3 flex flex-col gap-2">{pendingFiles.map((file) => <FileRow key={file.id} creative={file} onRemove={() => removePendingFile(file.id)} />)}</div>}
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-border p-6">
            <Button type="button" variant="outline" onClick={closeCreate} disabled={uploading}>Cancelar</Button>
            <Button type="submit" disabled={uploading}><Plus data-icon="inline-start" /> {uploading ? 'Enviando criativos...' : 'Criar campanha'}</Button>
          </div>
        </form>
      </dialog>
    </section>
  );
}

function SummaryMetric({ label, value, footnote, icon }: { label: string; value: string; footnote: string; icon: React.ReactNode }) {
  return <div className="flex min-h-32 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-sm">
    <div className="flex items-center justify-between gap-3"><span className="text-sm text-muted-foreground">{label}</span><span className="text-muted-foreground">{icon}</span></div>
    <div><p className="text-2xl font-semibold tracking-tight text-foreground">{value}</p><p className="mt-1 text-xs text-muted-foreground">{footnote}</p></div>
  </div>;
}

function CampaignCard({ campaign, creatives, onOpen, onToggleStatus, onDelete }: { campaign: Campaign; creatives: Creative[]; onOpen: () => void; onToggleStatus: () => void; onDelete: () => void }) {
  const investment = parseMoney(campaign.value);
  const leads = Number(campaign.leads) || 0;
  const costPerLead = leads > 0 ? investment / leads : null;
  const previews = creatives.slice(0, 3);

  const isPaused = campaign.status === 'paused';

  return <article data-campaign-status={isPaused ? 'paused' : 'active'} className="group overflow-hidden rounded-xl border bg-card transition">
    <button type="button" onClick={onOpen} className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" aria-label={`Abrir campanha ${campaign.name}`}>
      <div className="relative flex aspect-[16/7] items-center justify-center overflow-hidden bg-muted">
        {previews.length ? <div className="flex size-full gap-1">{previews.map((creative) => <CreativeVisual key={creative.id} creative={creative} compact />)}</div> : <div className="flex flex-col items-center gap-2 text-muted-foreground"><div className="flex size-11 items-center justify-center rounded-full bg-background"><ImagePlus className="size-5" /></div><span className="text-xs">Adicione um criativo</span></div>}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-background/95 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm"><span className="size-1.5 rounded-full bg-primary" /> Meta Ads</span>
        <span className={`absolute right-3 top-3 rounded-full bg-background/95 px-2.5 py-1 text-xs font-medium shadow-sm ${isPaused ? 'text-destructive' : 'text-success'}`}>{isPaused ? 'Pausada' : 'Ativa'}</span>
      </div>
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate font-semibold text-foreground">{campaign.name}</h3><p className="mt-1 truncate text-xs text-muted-foreground">{campaign.targeting || 'Campanha Meta Ads'} · {campaign.week || 'Mês atual'}</p></div><ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition group-hover:text-primary" /></div>
        <div className="grid grid-cols-3 gap-2 border-t border-border pt-3">
          <div><p className="text-[11px] text-muted-foreground">Chegadas</p><p className="mt-1 text-sm font-semibold text-foreground">{leads}</p></div>
          <div><p className="text-[11px] text-muted-foreground">Custo do lead</p><p className="mt-1 text-sm font-semibold text-foreground">{costPerLead === null ? '—' : formatMoney(costPerLead)}</p></div>
          <div><p className="text-[11px] text-muted-foreground">Investido</p><p className="mt-1 text-sm font-semibold text-foreground">{formatMoney(investment)}</p></div>
        </div>
      </div>
    </button>
    <div className="flex items-center justify-end border-t border-border bg-muted/20 px-4 py-2.5">
      <div className="flex items-center gap-1">
        <button type="button" aria-label={campaign.status === 'paused' ? 'Ativar campanha' : 'Pausar campanha'} title={campaign.status === 'paused' ? 'Ativar campanha' : 'Pausar campanha'} onClick={onToggleStatus} className="rounded-md p-2 text-muted-foreground hover:bg-background hover:text-foreground">{campaign.status === 'paused' ? <Play className="size-4" /> : <Pause className="size-4" />}</button>
        <button type="button" aria-label={`Excluir ${campaign.name}`} title="Excluir campanha" onClick={onDelete} className="rounded-md p-2 text-muted-foreground hover:bg-background hover:text-destructive"><Trash2 className="size-4" /></button>
      </div>
    </div>
  </article>;
}

function CreativesSection({ creatives, uploading, error, onAdd, onRemove }: { creatives: Creative[]; uploading: boolean; error: string; onAdd: (files: File[]) => void; onRemove: (creative: Creative) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
  return <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <button type="button" aria-expanded={expanded} aria-controls="campaign-creatives" onClick={() => setExpanded((value) => !value)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left">
        <ChevronDown className={`size-5 shrink-0 text-muted-foreground transition-transform ${expanded ? '' : '-rotate-90'}`} aria-hidden="true" />
        <span><span className="block font-semibold text-foreground">Criativos</span><span className="mt-1 block text-sm text-muted-foreground">Imagens e vídeos usados nos anúncios · {creatives.length} de {MAX_CREATIVES}</span></span>
      </button>
      <input ref={input} type="file" accept="image/*,video/*" multiple className="sr-only" onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ''; if (!files.length) return; setExpanded(true); onAdd(files); }} />
      <Button variant="outline" disabled={uploading || creatives.length >= MAX_CREATIVES} onClick={() => input.current?.click()}><Upload data-icon="inline-start" /> {uploading ? 'Enviando...' : 'Adicionar criativo'}</Button>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    {expanded && (creatives.length > 0 ? <div id="campaign-creatives" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {creatives.map((creative) => <div key={creative.id} className="overflow-hidden rounded-lg border border-border bg-background">
        <CreativeVisual creative={creative} />
        <div className="flex items-center justify-between gap-2 p-2.5"><div className="min-w-0"><p className="truncate text-sm font-medium text-foreground">{creative.name}</p><p className="text-xs text-muted-foreground">{formatSize(creative.size)}</p></div><button type="button" aria-label={`Remover ${creative.name}`} onClick={() => onRemove(creative)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-4" /></button></div>
      </div>)}
    </div> : <p id="campaign-creatives" className="mt-4 rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">Nenhum criativo adicionado ainda.</p>)}
  </section>;
}

function CampaignDetail({ campaign, onBack, onUpdate, onAddCreatives, onRemoveCreative, uploading, uploadError }: { campaign: Campaign; onBack: () => void; onUpdate: (updates: Partial<Campaign>) => void; onAddCreatives: (files: File[]) => void; onRemoveCreative: (creative: Creative) => void; uploading: boolean; uploadError: string }) {
  const leads = Number(campaign.leads) || 0;
  const gained = Number(campaign.gained) || 0;
  const investment = parseMoney(campaign.value);
  const costPerArrival = leads ? investment / leads : 0;
  const costPerConversation = costPerArrival;
  const conversionRate = leads ? Math.round((gained / leads) * 100) : 0;

  return <div className="flex flex-col gap-5">
    <div className="flex items-start gap-3">
      <button type="button" onClick={onBack} aria-label="Voltar para campanhas" className="mt-1 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><ArrowLeft className="size-4" /></button>
      <div className="min-w-0 flex-1"><div className="flex items-center gap-2 text-xs text-muted-foreground"><span>Campanhas</span><ChevronRight className="size-3" /><span>{campaign.platform || 'Meta Ads'}</span></div><h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-foreground">{campaign.name}</h1><p className="mt-1 text-sm text-muted-foreground">{campaign.targeting || 'Geração de leads'} · {campaign.week || months[new Date().getMonth()]}</p></div>
      <Button variant="outline" onClick={() => onUpdate({ status: campaign.status === 'paused' ? 'active' : 'paused' })}>{campaign.status === 'paused' ? <Play data-icon="inline-start" /> : <Pause data-icon="inline-start" />}{campaign.status === 'paused' ? 'Ativar' : 'Pausar'}</Button>
    </div>

    <div className="grid gap-4">
      <section className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <MetricPanel label="Investimento" value={formatMoney(investment)} detail={`${leads ? formatMoney(costPerArrival) : '—'} por chegada`} />
          <MetricPanel label="Chegadas" value={String(leads)} detail={leads ? `${formatMoney(costPerArrival)} cada` : 'Nenhuma chegada registrada'} />
          <MetricPanel label="Vendas" value={String(gained)} detail={`${conversionRate}% das chegadas`} />
          <MetricPanel label="Custo por conversa" value={leads ? formatMoney(costPerConversation) : '—'} detail={`${leads} ${leads === 1 ? 'conversa iniciada' : 'conversas iniciadas'}`} />
        </div>
      </section>
    </div>

    <CreativesSection creatives={campaign.creatives ?? []} uploading={uploading} error={uploadError} onAdd={onAddCreatives} onRemove={onRemoveCreative} />

    <WeeklyMetricsTable campaign={campaign} onUpdate={onUpdate} />

  </div>;
}

function WeeklyMetricsTable({ campaign, onUpdate }: { campaign: Campaign; onUpdate: (updates: Partial<Campaign>) => void }) {
  const rows = campaign.weeklyMetrics ?? [];
  const initializedCampaignRef = useRef<number | null>(null);
  const toDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const buildRows = (count: number): WeeklyCampaignMetric[] => Array.from({ length: count }, () => ({ id: crypto.randomUUID(), startDate: '', endDate: '', investment: '', messages: '', frequency: '' }));
  const isAutoDated = (row: WeeklyCampaignMetric) => {
    if (!row.startDate || !row.endDate || row.investment || row.messages || row.frequency) return false;
    const days = (new Date(`${row.endDate}T12:00:00`).getTime() - new Date(`${row.startDate}T12:00:00`).getTime()) / 86400000;
    return Math.round(days) === 7;
  };

  useEffect(() => {
    if (initializedCampaignRef.current === campaign.id) return;
    initializedCampaignRef.current = campaign.id;
    if (campaign.weeklyMetrics === undefined) {
      onUpdate({ weeklyMetrics: buildRows(5) });
      return;
    }
    const current = campaign.weeklyMetrics.map((row) => isAutoDated(row) ? { ...row, startDate: '', endDate: '' } : row);
    const changed = current.some((row, index) => row !== campaign.weeklyMetrics?.[index]);
    if (changed) onUpdate({ weeklyMetrics: current });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign.id]);

  const updateRow = (id: string, updates: Partial<WeeklyCampaignMetric>) => onUpdate({ weeklyMetrics: rows.map((row) => row.id === id ? { ...row, ...updates } : row) });
  const addRow = () => onUpdate({ weeklyMetrics: [...rows, ...buildRows(1)] });
  const removeRow = (id: string) => onUpdate({ weeklyMetrics: rows.filter((row) => row.id !== id) });
  const inputClass = 'h-10 w-full min-w-28 rounded-md border border-input bg-background px-2.5 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return <section className="overflow-hidden rounded-xl border border-border bg-card">
    <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div><h2 className="font-semibold text-foreground">Acompanhamento semanal</h2><p className="mt-1 text-sm text-muted-foreground">Registre os resultados da campanha a cada semana.</p></div>
      <Button variant="outline" onClick={addRow}><Plus data-icon="inline-start" /> Adicionar semana</Button>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1100px] table-fixed border-collapse text-left text-sm">
        <colgroup><col className="w-[17%]" /><col className="w-[13%]" /><col className="w-[18%]" /><col className="w-[17%]" /><col className="w-[18%]" /><col className="w-[14%]" /><col className="w-[3%]" /></colgroup>
        <thead className="bg-muted/50 text-xs font-medium text-muted-foreground"><tr><th scope="col" className="px-4 py-3">Data (semana)</th><th scope="col" className="px-4 py-3">Anúncio</th><th scope="col" className="px-4 py-3">Investimento</th><th scope="col" className="px-4 py-3">Mensagens</th><th scope="col" className="px-4 py-3">Custo por mensagem</th><th scope="col" className="px-2 py-3"><span className="sr-only">Ações</span></th></tr></thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => {
            const messages = Number(row.messages) || 0;
            const cost = messages > 0 ? parseMoney(row.investment) / messages : null;
            return <tr key={row.id}>
              <td className="px-4 py-3"><WeekDateRangePicker row={row} onChange={(updates) => updateRow(row.id, updates)} /></td>
              <td className="px-4 py-3 font-medium text-foreground">{campaign.name}</td>
              <td className="px-4 py-3"><label className="sr-only" htmlFor={`investment-${row.id}`}>Investimento semanal</label><div className="flex items-center gap-1"><span className="text-muted-foreground">R$</span><input id={`investment-${row.id}`} inputMode="decimal" value={row.investment} onChange={(event) => updateRow(row.id, { investment: event.target.value })} placeholder="0,00" className={inputClass} /></div></td>
              <td className="px-4 py-3"><label className="sr-only" htmlFor={`messages-${row.id}`}>Quantidade de mensagens</label><input id={`messages-${row.id}`} inputMode="numeric" value={row.messages} onChange={(event) => updateRow(row.id, { messages: event.target.value })} placeholder="0" className={inputClass} /></td>
              <td className="px-4 py-3 font-medium tabular-nums text-foreground">{cost === null ? '—' : formatMoney(cost)}</td>
              
              <td className="px-4 py-3"><button type="button" aria-label="Excluir semana" onClick={() => removeRow(row.id)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-4" /></button></td>
            </tr>;
          })}
          {!rows.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Nenhuma semana registrada. Adicione uma linha para começar.</td></tr>}
        </tbody>
      </table>
    </div>
  </section>;
}

function WeekDateRangePicker({ row, onChange }: { row: WeeklyCampaignMetric; onChange: (updates: Partial<WeeklyCampaignMetric>) => void }) {
  const [open, setOpen] = useState(false);
  const [startSelection, setStartSelection] = useState('');
  const [view, setView] = useState(() => {
    const date = row.startDate ? new Date(`${row.startDate}T12:00:00`) : new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const [calendarPosition, setCalendarPosition] = useState({ top: 0, left: 0 });
  const pad = (value: number) => String(value).padStart(2, '0');
  const toKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const fromKey = (key: string) => {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
  };
  const displayDay = (key: string) => key ? key.slice(8, 10) : '—';
  const weekdays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  const firstWeekday = new Date(view.getFullYear(), view.getMonth(), 1).getDay();
  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => toKey(new Date(view.getFullYear(), view.getMonth(), index + 1))),
  ];
  const selectedStart = startSelection || row.startDate;
  const selectedEnd = startSelection ? '' : row.endDate;
  const monthLabel = view.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  useEffect(() => {
    if (!open) return;
    const positionCalendar = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const width = Math.min(288, window.innerWidth - 24);
      const height = 370;
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
      const top = rect.bottom + height + 8 <= window.innerHeight ? rect.bottom + 8 : Math.max(12, rect.top - height - 8);
      setCalendarPosition({ top, left });
    };
    positionCalendar();
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!containerRef.current?.contains(target) && !calendarRef.current?.contains(target)) setOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', positionCalendar);
    window.addEventListener('scroll', positionCalendar, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', positionCalendar);
      window.removeEventListener('scroll', positionCalendar, true);
    };
  }, [open]);

  const toggleCalendar = () => {
    if (!open) {
      const date = row.startDate ? new Date(`${row.startDate}T12:00:00`) : new Date();
      setView(new Date(date.getFullYear(), date.getMonth(), 1));
      setStartSelection('');
    }
    setOpen(!open);
  };

  const selectDay = (key: string) => {
    if (!startSelection) {
      setStartSelection(key);
      return;
    }
    onChange(startSelection <= key ? { startDate: startSelection, endDate: key } : { startDate: key, endDate: startSelection });
    setStartSelection('');
    setOpen(false);
  };

  return <div ref={containerRef} className="relative inline-flex">
    <button ref={triggerRef} type="button" onClick={toggleCalendar} aria-haspopup="dialog" aria-expanded={open} aria-label={`Selecionar período: ${displayDay(row.startDate)} até ${displayDay(row.endDate)}`} className="flex h-10 min-w-36 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm font-medium text-foreground hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className={row.startDate ? '' : 'text-muted-foreground/60'}>{row.startDate ? displayDay(row.startDate) : 'dd'}</span><span className="text-muted-foreground">até</span><span className={row.endDate ? '' : 'text-muted-foreground/60'}>{row.endDate ? displayDay(row.endDate) : 'dd'}</span><CalendarDays className="ml-auto size-4 text-muted-foreground" />
    </button>
    {open && typeof document !== 'undefined' && createPortal(<div ref={calendarRef} role="dialog" aria-label="Selecionar intervalo semanal" className="fixed z-[100] w-72 rounded-lg border border-border bg-card p-3 shadow-lg" style={{ top: calendarPosition.top, left: calendarPosition.left }}>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))} aria-label="Mês anterior" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><ChevronLeft className="size-4" /></button>
        <span className="text-sm font-semibold capitalize text-foreground" aria-live="polite">{monthLabel}</span>
        <button type="button" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))} aria-label="Próximo mês" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {weekdays.map((day, index) => <span key={`${day}-${index}`} className="flex h-8 items-center justify-center text-xs font-medium text-muted-foreground">{day}</span>)}
        {cells.map((key, index) => {
          if (!key) return <span key={`blank-${index}`} />;
          const date = fromKey(key);
          const isSelected = key === selectedStart || key === selectedEnd;
          const inRange = selectedStart && selectedEnd && key > selectedStart && key < selectedEnd;
          const today = key === toKey(new Date());
          return <button key={key} type="button" onClick={() => selectDay(key)} aria-pressed={isSelected} aria-label={date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} className={`mx-auto flex size-8 items-center justify-center rounded-md text-xs transition-colors ${isSelected ? 'bg-primary font-semibold text-primary-foreground' : inRange ? 'bg-primary/10 text-foreground' : `text-foreground hover:bg-muted ${today ? 'font-semibold text-primary' : ''}`}`}>{date.getDate()}</button>;
        })}
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground" aria-live="polite">{startSelection ? 'Agora selecione o dia final.' : 'Selecione o início e o fim da semana.'}</p>
    </div>, document.body)}
  </div>;
}

function MetricPanel({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="min-h-28 rounded-xl border border-border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>;
}

function FileRow({ creative, onRemove }: { creative: Creative; onRemove: () => void }) {
  return <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-2.5"><div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground">{creative.type === 'video' ? <Film className="size-4" /> : <img src={creative.url} alt="" className="size-full object-cover" />}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-foreground">{creative.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{formatSize(creative.size)}</p></div><button type="button" aria-label={`Remover ${creative.name}`} onClick={onRemove} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><X className="size-4" /></button></div>;
}

function CreativeVisual({ creative, compact = false }: { creative: Creative; compact?: boolean }) {
  return creative.type === 'video' ? <video src={creative.url} controls={!compact} muted={compact} playsInline preload="metadata" aria-label={`Vídeo: ${creative.name}`} className={`w-full bg-muted object-cover ${compact ? 'h-full' : 'aspect-video'}`} /> : <img src={creative.url} alt={`Criativo: ${creative.name}`} className={`w-full bg-muted object-cover ${compact ? 'h-full' : 'aspect-video'}`} />;
}
