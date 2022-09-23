import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  type DataKinds,
  type TimeScope,
  type VanishState,
  type DomainStat,
  scopeToMs,
  extractDomain,
  getCurrentTab,
  countHistoryForDomain,
  vanishDomain,
  loadState,
  saveState,
  addToBlocklist,
  removeFromBlocklist,
  incrementErased,
  faviconUrl,
  getTopDomains,
  searchDomains,
} from './lib/chrome';

type Tab = 'vanish' | 'auto' | 'manual';

const SCOPE_OPTIONS: { value: TimeScope; label: string; desc: string }[] = [
  { value: 'hour', label: '1H', desc: 'past hour' },
  { value: 'day', label: '24H', desc: 'past 24 hours' },
  { value: 'week', label: '1W', desc: 'past week' },
  { value: 'month', label: '1M', desc: 'past month' },
  { value: 'all', label: 'ALL', desc: 'all time' },
];

const DATA_KINDS: { key: keyof DataKinds; label: string; desc: string }[] = [
  { key: 'history', label: 'History & URL bar', desc: 'Browsing history + autocomplete suggestions' },
  { key: 'formData', label: 'Form data', desc: 'Saved fields, autofill entries' },
  { key: 'cookies', label: 'Cookies & sessions', desc: 'Will log you out of this site' },
  { key: 'cache', label: 'Cache', desc: 'Images, scripts, stored responses' },
  { key: 'localStorage', label: 'Site data', desc: 'localStorage, IndexedDB, SW' },
  { key: 'downloads', label: 'Downloads list', desc: 'Entries in download history' },
];

export const Popup: React.FC = () => {
  const [tab, setTab] = useState<Tab>('vanish');
  const [state, setState] = useState<VanishState | null>(null);
  const [currentDomain, setCurrentDomain] = useState<string>('');
  const [currentTitle, setCurrentTitle] = useState<string>('');
  const [count, setCount] = useState<number | null>(null);
  const [scope, setScope] = useState<TimeScope>('all');
  const [kinds, setKinds] = useState<DataKinds>({
    history: true, cookies: false, cache: false, localStorage: false, formData: true, downloads: false,
  });
  const [manualDomain, setManualDomain] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [animateBurst, setAnimateBurst] = useState(false);
  const [topDomains, setTopDomains] = useState<DomainStat[] | null>(null);
  const [suggestions, setSuggestions] = useState<DomainStat[]>([]);
  const [blocklistInput, setBlocklistInput] = useState('');

  // Load state + current tab
  useEffect(() => {
    (async () => {
      const s = await loadState();
      setState(s);
      setKinds(s.defaultKinds);
      setScope(s.defaultScope);

      const tab = await getCurrentTab();
      if (tab?.url) {
        const d = extractDomain(tab.url);
        setCurrentDomain(d);
        setCurrentTitle(tab.title || '');
      }
    })();
  }, []);

  // Update history count when scope/domain changes
  useEffect(() => {
    if (!currentDomain) { setCount(null); return; }
    (async () => {
      setCount(null);
      const n = await countHistoryForDomain(currentDomain, scopeToMs(scope));
      setCount(n);
    })();
  }, [currentDomain, scope]);

  // Load top visited domains on mount (aggregate from history)
  useEffect(() => {
    (async () => {
      const top = await getTopDomains(15);
      setTopDomains(top);
    })();
  }, []);

  // Debounced autocomplete search
  useEffect(() => {
    if (!manualDomain.trim()) {
      setSuggestions([]);
      return;
    }
    const handle = setTimeout(async () => {
      const results = await searchDomains(manualDomain, 10);
      setSuggestions(results);
    }, 180);
    return () => clearTimeout(handle);
  }, [manualDomain]);

  const targetDomain = tab === 'manual' ? manualDomain.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '').split('/')[0] : currentDomain;
  const canVanish = targetDomain && !busy && Object.values(kinds).some(v => v);

  const handleVanish = useCallback(async () => {
    if (!canVanish || !targetDomain) return;
    setBusy(true); setResult(null);
    try {
      const res = await vanishDomain(targetDomain, scope, kinds);
      await incrementErased(res.historyDeleted);
      setAnimateBurst(true);
      setTimeout(() => setAnimateBurst(false), 600);
      setResult({
        kind: 'ok',
        msg: res.historyDeleted > 0
          ? `Erased ${res.historyDeleted} entries${res.dataCleared ? ' + site data' : ''}`
          : res.dataCleared ? 'Site data cleared' : 'Nothing to erase',
      });
      // Refresh count
      const n = await countHistoryForDomain(targetDomain, scopeToMs(scope));
      setCount(n);
      // Refresh state for stats
      const s = await loadState();
      setState(s);
      // Refresh top domains (history changed)
      const top = await getTopDomains(15);
      setTopDomains(top);
      // Also refresh suggestions if currently shown
      if (manualDomain.trim()) {
        const matches = await searchDomains(manualDomain, 10);
        setSuggestions(matches);
      }
    } catch (e: any) {
      setResult({ kind: 'err', msg: e?.message || 'Failed' });
    }
    setBusy(false);
  }, [canVanish, targetDomain, scope, kinds, manualDomain]);

  const handleToggleKind = (key: keyof DataKinds) => {
    setKinds(k => ({ ...k, [key]: !k[key] }));
  };

  const handleAddCurrentToBlocklist = async () => {
    if (!currentDomain) return;
    await addToBlocklist(currentDomain);
    const s = await loadState(); setState(s);
  };

  const handleRemoveBlock = async (d: string) => {
    await removeFromBlocklist(d);
    const s = await loadState(); setState(s);
  };

  const handleAddManual = async () => {
    const d = blocklistInput.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '').split('/')[0];
    if (!d) return;
    await addToBlocklist(d);
    setBlocklistInput('');
    const s = await loadState(); setState(s);
  };

  const handleToggleAuto = async () => {
    if (!state) return;
    await saveState({ autoEnabled: !state.autoEnabled });
    const s = await loadState(); setState(s);
  };

  // Persist preference changes
  useEffect(() => { if (state) saveState({ defaultKinds: kinds, defaultScope: scope }); }, [kinds, scope]);

  const scopeMeta = useMemo(() => SCOPE_OPTIONS.find(s => s.value === scope), [scope]);

  return (
    <div className="relative w-[380px] min-h-[500px] flex flex-col z-10">
      {/* HEADER */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-white/[0.05]">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #a78bfa 0%, #8b5cf6 100%)', boxShadow: '0 0 18px rgba(167,139,250,0.4)' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2 L12 22 M2 12 L22 12" opacity="0.25" />
              <circle cx="12" cy="12" r="6" />
              <circle cx="12" cy="12" r="2" fill="white" />
            </svg>
          </div>
          <div>
            <h1 className="text-[13px] font-bold tracking-[0.2em]">VANISH</h1>
            <p className="text-[8px] text-muted tracking-[0.15em] uppercase mt-0.5">Erase Site Traces</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {state && state.totalErased > 0 && (
            <div className="flex flex-col items-end">
              <span className="text-[14px] font-mono font-semibold text-primary leading-none">{state.totalErased.toLocaleString()}</span>
              <span className="text-[7px] text-dim uppercase tracking-[0.15em] mt-0.5">erased</span>
            </div>
          )}
        </div>
      </header>

      {/* TABS */}
      <nav className="flex px-3 pt-3 gap-1">
        {(['vanish', 'auto', 'manual'] as Tab[]).map(t => (
          <button key={t} onClick={() => { setTab(t); setResult(null); }}
            className={`flex-1 px-3 py-1.5 rounded-md text-[9px] font-semibold uppercase tracking-[0.15em] transition-all ${
              tab === t
                ? 'bg-primary/10 text-primary border border-primary/25'
                : 'text-muted border border-transparent hover:text-text hover:bg-white/[0.03]'
            }`}>
            {t === 'vanish' ? 'Current' : t === 'auto' ? 'Auto' : 'Browse'}
          </button>
        ))}
      </nav>

      {/* BODY */}
      <div className="flex-1 p-3 overflow-y-auto" style={{ maxHeight: 550 }}>
        {tab === 'vanish' && (
          <div className="space-y-3 fade-in">
            <SiteCard domain={currentDomain} title={currentTitle} count={count} scope={scopeMeta?.desc || ''} burst={animateBurst} />
            <ScopePills scope={scope} onChange={setScope} />
            <DataKindsSection kinds={kinds} onToggle={handleToggleKind} />
            <VanishButton disabled={!canVanish} busy={busy} count={count} kinds={kinds} onClick={handleVanish} />
            {result && <ResultBar result={result} />}
            <BlocklistQuickAdd currentDomain={currentDomain} isOn={state?.autoBlocklist.includes(currentDomain) || false} onAdd={handleAddCurrentToBlocklist} onRemove={() => handleRemoveBlock(currentDomain)} />
          </div>
        )}

        {tab === 'manual' && (
          <div className="space-y-3 fade-in">
            {/* Search input with integrated icon */}
            <div className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
              </div>
              <input value={manualDomain}
                onChange={e => setManualDomain(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && canVanish) handleVanish();
                  if (e.key === 'Escape') setManualDomain('');
                }}
                placeholder="Search or type a domain…"
                className="field pl-9 pr-8" autoFocus />
              {manualDomain && (
                <button onClick={() => setManualDomain('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded flex items-center justify-center text-muted hover:text-text hover:bg-white/[0.06] transition-all"
                  title="Clear">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 6 L6 18 M6 6 L18 18" />
                  </svg>
                </button>
              )}
            </div>

            {/* Suggestions list (autocomplete) or Top domains (empty state) */}
            {manualDomain.trim() ? (
              <DomainList
                title={`MATCHES (${suggestions.length})`}
                domains={suggestions}
                selected={targetDomain}
                highlight={manualDomain.trim().toLowerCase()}
                emptyText={suggestions.length === 0 ? `No history entries matching "${manualDomain}"` : ''}
                onSelect={d => setManualDomain(d)}
              />
            ) : (
              <DomainList
                title={topDomains === null ? 'LOADING…' : `MOST VISITED (${topDomains.length})`}
                domains={topDomains || []}
                loading={topDomains === null}
                selected={null}
                emptyText={topDomains?.length === 0 ? 'No browsing history yet' : ''}
                onSelect={d => setManualDomain(d)}
              />
            )}

            {/* Only show vanish controls when a target is picked */}
            {manualDomain.trim() && (
              <div className="space-y-3 fade-in pt-1">
                <ScopePills scope={scope} onChange={setScope} />
                <DataKindsSection kinds={kinds} onToggle={handleToggleKind} />
                <VanishButton disabled={!canVanish} busy={busy} count={null} kinds={kinds} onClick={handleVanish} />
                {result && <ResultBar result={result} />}
              </div>
            )}
          </div>
        )}

        {tab === 'auto' && state && (
          <div className="space-y-3 fade-in">
            <div className="rounded-lg border border-border bg-white/[0.015] p-3 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-text">Auto-vanish</p>
                <p className="text-[9px] text-muted mt-0.5">Auto-delete visits to listed sites in the background.</p>
              </div>
              <input type="checkbox" checked={state.autoEnabled} onChange={handleToggleAuto} className="toggle" />
            </div>

            <div className="space-y-2">
              <div className="flex gap-2">
                <input value={blocklistInput} onChange={e => setBlocklistInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddManual()}
                  placeholder="Add domain to blocklist…"
                  className="field flex-1" />
                <button onClick={handleAddManual} disabled={!blocklistInput.trim()}
                  className="px-3 rounded-md text-[10px] font-semibold uppercase tracking-[0.1em] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.25)', color: '#a78bfa' }}>ADD</button>
              </div>
              {currentDomain && !state.autoBlocklist.includes(currentDomain) && (
                <button onClick={handleAddCurrentToBlocklist}
                  className="w-full text-[9px] py-1.5 rounded-md text-muted hover:text-primary hover:bg-primary/5 border border-dashed border-white/[0.06] hover:border-primary/25 transition-all uppercase tracking-[0.1em]">
                  + Add current site ({currentDomain})
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[9px] text-muted uppercase tracking-[0.15em] font-semibold">Blocklist ({state.autoBlocklist.length})</p>
              </div>
              {state.autoBlocklist.length === 0 ? (
                <div className="py-6 px-4 rounded-lg border border-dashed border-white/[0.06] text-center">
                  <p className="text-[10px] text-muted">No blocked sites yet</p>
                  <p className="text-[9px] text-dim mt-1">Add sites above to auto-erase visits</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {state.autoBlocklist.map(d => (
                    <div key={d} className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white/[0.02] border border-white/[0.04] group hover:border-white/[0.08] transition-all">
                      <img src={faviconUrl(d)} className="w-4 h-4 rounded-sm opacity-80" alt="" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                      <span className="flex-1 text-[11px] font-mono text-text truncate">{d}</span>
                      <button onClick={() => handleRemoveBlock(d)}
                        className="opacity-40 group-hover:opacity-100 text-danger hover:text-danger transition-all"
                        title="Remove">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 6 L6 18 M6 6 L18 18" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Sub components ────────────────────────────────────────

const SiteCard: React.FC<{ domain: string; title: string; count: number | null; scope: string; burst: boolean }> = ({ domain, title, count, scope, burst }) => {
  if (!domain) {
    return (
      <div className="rounded-lg border border-border bg-white/[0.015] p-3">
        <p className="text-[11px] text-muted">No active tab detected</p>
      </div>
    );
  }
  return (
    <div className={`rounded-lg border border-border bg-white/[0.015] p-3 relative overflow-hidden ${burst ? 'vanish-burst' : ''}`}>
      <div className="flex items-center gap-3">
        <div className="relative">
          <img src={faviconUrl(domain, 64)} className="w-8 h-8 rounded-md" alt=""
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
          <div className="absolute inset-0 rounded-md" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.05)' }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-semibold text-text truncate">{domain}</p>
          {title && <p className="text-[9px] text-dim truncate mt-0.5">{title}</p>}
        </div>
        <div className="text-right flex-shrink-0">
          {count === null ? (
            <div className="h-3 w-10 rounded loading-shimmer" />
          ) : (
            <>
              <div className="text-[18px] font-mono font-semibold text-primary leading-none">{count}</div>
              <div className="text-[7px] text-dim uppercase tracking-[0.15em] mt-1">in {scope}</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const ScopePills: React.FC<{ scope: TimeScope; onChange: (s: TimeScope) => void }> = ({ scope, onChange }) => (
  <div>
    <p className="text-[9px] text-muted uppercase tracking-[0.15em] font-semibold mb-1.5">Time Scope</p>
    <div className="flex gap-1">
      {SCOPE_OPTIONS.map(opt => (
        <button key={opt.value} onClick={() => onChange(opt.value)}
          className={`flex-1 py-1.5 rounded-md text-[10px] font-semibold tracking-[0.08em] transition-all ${
            scope === opt.value
              ? 'bg-primary/15 text-primary border border-primary/30'
              : 'text-muted border border-transparent hover:text-text hover:bg-white/[0.03]'
          }`}>
          {opt.label}
        </button>
      ))}
    </div>
  </div>
);

const DataKindsSection: React.FC<{ kinds: DataKinds; onToggle: (k: keyof DataKinds) => void }> = ({ kinds, onToggle }) => (
  <div>
    <p className="text-[9px] text-muted uppercase tracking-[0.15em] font-semibold mb-1.5">What to Erase</p>
    <div className="space-y-1">
      {DATA_KINDS.map(d => (
        <label key={d.key} className="flex items-start gap-2.5 px-2.5 py-2 rounded-md bg-white/[0.015] border border-white/[0.04] hover:border-white/[0.08] cursor-pointer transition-all">
          <input type="checkbox" checked={kinds[d.key]} onChange={() => onToggle(d.key)} className="check mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-medium text-text leading-tight">{d.label}</p>
            <p className="text-[9px] text-dim mt-0.5 leading-tight">{d.desc}</p>
          </div>
        </label>
      ))}
    </div>
  </div>
);

const VanishButton: React.FC<{ disabled: boolean; busy: boolean; count: number | null; kinds: DataKinds; onClick: () => void }> = ({ disabled, busy, count, kinds, onClick }) => {
  const activeKinds = Object.values(kinds).filter(Boolean).length;
  const label = busy ? 'VANISHING…' : count !== null && count > 0 ? `VANISH ${count} ENTRIES` : 'VANISH';
  return (
    <button onClick={onClick} disabled={disabled}
      className="w-full py-3 rounded-lg text-[12px] font-bold tracking-[0.25em] transition-all relative overflow-hidden group disabled:opacity-40 disabled:cursor-not-allowed"
      style={{
        background: disabled ? 'rgba(255,255,255,0.02)' : 'linear-gradient(180deg, rgba(167,139,250,0.18) 0%, rgba(139,92,246,0.12) 100%)',
        border: `1px solid ${disabled ? 'rgba(255,255,255,0.05)' : 'rgba(167,139,250,0.4)'}`,
        color: disabled ? '#4a4a52' : '#c4b5fd',
        boxShadow: disabled ? 'none' : '0 0 30px rgba(167,139,250,0.15), inset 0 1px 0 rgba(255,255,255,0.05)',
      }}>
      <span className="relative z-10">{label}</span>
      {!disabled && !busy && (
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ background: 'linear-gradient(180deg, rgba(167,139,250,0.1) 0%, rgba(139,92,246,0.05) 100%)' }} />
      )}
      {!disabled && (
        <div className="absolute bottom-1 right-2 text-[8px] font-mono opacity-50 tracking-wider">
          {activeKinds} {activeKinds === 1 ? 'TYPE' : 'TYPES'}
        </div>
      )}
    </button>
  );
};

const ResultBar: React.FC<{ result: { kind: 'ok' | 'err'; msg: string } }> = ({ result }) => (
  <div className={`rounded-md px-3 py-2 text-[10px] font-mono fade-in ${
    result.kind === 'ok' ? 'bg-success/10 text-success border border-success/25' : 'bg-danger/10 text-danger border border-danger/25'
  }`}>
    <div className="flex items-center gap-2">
      {result.kind === 'ok' ? (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 L9 17 L4 12" /></svg>
      ) : (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M12 8 L12 13 M12 16 L12.01 16" /></svg>
      )}
      <span>{result.msg}</span>
    </div>
  </div>
);

const BlocklistQuickAdd: React.FC<{ currentDomain: string; isOn: boolean; onAdd: () => void; onRemove: () => void }> = ({ currentDomain, isOn, onAdd, onRemove }) => {
  if (!currentDomain) return null;
  return (
    <button onClick={isOn ? onRemove : onAdd}
      className={`w-full px-3 py-2 rounded-md text-[10px] font-medium transition-all border flex items-center justify-center gap-2 ${
        isOn
          ? 'bg-success/8 text-success border-success/20 hover:bg-success/15'
          : 'bg-white/[0.015] text-muted border-white/[0.05] hover:border-primary/25 hover:text-primary'
      }`}>
      {isOn ? (
        <>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 L9 17 L4 12" /></svg>
          <span>Auto-vanish enabled for this site</span>
        </>
      ) : (
        <>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5 L12 19 M5 12 L19 12" /></svg>
          <span>Add to auto-vanish blocklist</span>
        </>
      )}
    </button>
  );
};

// ─── Domain list (top sites / autocomplete) ────────────────
interface DomainListProps {
  title: string;
  domains: DomainStat[];
  selected: string | null;
  onSelect: (domain: string) => void;
  loading?: boolean;
  emptyText?: string;
  highlight?: string;
}

const DomainList: React.FC<DomainListProps> = ({ title, domains, selected, onSelect, loading, emptyText, highlight }) => {
  return (
    <div>
      <p className="text-[8px] text-muted uppercase tracking-[0.18em] font-semibold mb-1.5 px-1 flex items-center justify-between">
        <span>{title}</span>
      </p>

      {loading ? (
        <div className="space-y-1">
          {[0, 1, 2, 3, 4].map(i => (
            <div key={i} className="h-[34px] rounded-md loading-shimmer" />
          ))}
        </div>
      ) : domains.length === 0 ? (
        <div className="py-5 px-4 rounded-lg border border-dashed border-white/[0.06] text-center">
          <p className="text-[10px] text-muted">{emptyText || 'No results'}</p>
        </div>
      ) : (
        <div className="space-y-0.5 max-h-[260px] overflow-y-auto pr-0.5">
          {domains.map(d => {
            const isSelected = selected === d.domain;
            const visitLabel = d.visitCount > 999 ? `${(d.visitCount / 1000).toFixed(1)}k` : `${d.visitCount}`;
            return (
              <button key={d.domain} onClick={() => onSelect(d.domain)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md transition-all text-left group ${
                  isSelected
                    ? 'bg-primary/10 border border-primary/25'
                    : 'bg-white/[0.015] border border-white/[0.03] hover:bg-white/[0.04] hover:border-white/[0.08]'
                }`}>
                <img src={faviconUrl(d.domain, 32)} className="w-4 h-4 rounded-sm flex-shrink-0 opacity-90"
                  alt="" onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }} />
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-mono text-text truncate">
                    {highlight ? <HighlightedText text={d.domain} query={highlight} /> : d.domain}
                  </p>
                  {d.title && (
                    <p className="text-[9px] text-dim truncate mt-0.5">{d.title}</p>
                  )}
                </div>
                <div className="flex-shrink-0 flex items-center gap-1.5">
                  <div className="text-right">
                    <span className="text-[10px] font-mono font-semibold text-muted group-hover:text-primary transition-colors">{visitLabel}</span>
                    <span className="text-[7px] text-dim uppercase tracking-wider ml-0.5">hits</span>
                  </div>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                    className="text-dim group-hover:text-primary transition-colors">
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const HighlightedText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  if (!query) return <>{text}</>;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(query.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-primary/25 text-primary rounded-sm px-0.5">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
};
