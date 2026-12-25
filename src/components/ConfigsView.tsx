import { useEffect, useState } from 'react';
import { Copy, Check, Download } from 'lucide-react';
import type { ConfigCatalogItem } from '../types.ts';
import { ArchitectureDiagram, renderArchitecturePngBase64 } from './ArchitectureDiagram.tsx';

interface ConfigsViewProps {
  onNotify: (msg: string) => void;
}

export function ConfigsView({ onNotify }: ConfigsViewProps) {
  const [catalog, setCatalog] = useState<ConfigCatalogItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('dockerfile');
  const [fileContent, setFileContent] = useState<string>('');
  const [loadingFile, setLoadingFile] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    fetch('/api/configs')
      .then((res) => res.json())
      .then((data: { items: ConfigCatalogItem[] }) => {
        setCatalog(data.items);
        if (data.items.length > 0) {
          setSelectedId(data.items[0].id);
        }
      })
      .catch(() => onNotify('Konfigürasyon listesi yüklenemedi.'));
  }, [onNotify]);

  useEffect(() => {
    if (!selectedId) return;
    setLoadingFile(true);
    fetch(`/api/configs/${encodeURIComponent(selectedId)}`)
      .then((res) => res.json())
      .then((data: { content?: string }) => {
        setFileContent(data.content ?? '');
      })
      .catch(() => setFileContent('# File could not be loaded'))
      .finally(() => setLoadingFile(false));
  }, [selectedId]);

  const activeItem = catalog.find((c) => c.id === selectedId);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(fileContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadDiagram = async () => {
    setExportingPng(true);
    try {
      const dataUrl = await renderArchitecturePngBase64();
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'ESOF401_TaskFlow_Architecture_Serdar_Bolelli.png';
      link.click();
      onNotify('Mimari diyagram PNG olarak indirildi.');
    } catch {
      onNotify('Diyagram indirilemedi.');
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Architecture Diagram */}
      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">System Architecture Diagram</h2>
            <p className="text-xs text-slate-500">
              Kod, Docker imajı, Prometheus metrikleri ve Loki JSON loglarının uçtan uca akışı.
            </p>
          </div>
          <button
            type="button"
            disabled={exportingPng}
            onClick={handleDownloadDiagram}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            {exportingPng ? 'Exporting...' : 'Download PNG'}
          </button>
        </div>
        <ArchitectureDiagram />
      </section>

      {/* Real Config File Inspector */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-200 bg-white lg:col-span-4 overflow-hidden h-fit">
          <div className="border-b border-slate-200 px-4 py-3">
            <h3 className="text-sm font-semibold text-slate-900">Repository Files</h3>
          </div>
          <ul className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto clean-scroll">
            {catalog.map((item) => {
              const active = item.id === selectedId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className={`font-mono text-xs font-semibold ${active ? 'text-teal-800' : 'text-slate-900'}`}>
                      {item.label}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {item.phase} · {item.path}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-4 lg:col-span-8">
          {activeItem && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-mono text-sm font-semibold text-slate-900">{activeItem.path}</h3>
                <span className="text-xs text-slate-500">{activeItem.phase}</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">{activeItem.summaryTr}</p>

              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                <div className="text-xs font-semibold text-slate-900">Önemli Satırların Açıklaması (Hoca Sözlü Kontrolü İçin)</div>
                {activeItem.keyLines.map((kl) => (
                  <div key={kl.line} className="text-xs leading-relaxed text-slate-700">
                    <code className="font-mono font-semibold text-teal-800">{kl.line}</code>
                    <span className="mx-1.5 text-slate-400">—</span>
                    <span>{kl.noteTr}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-slate-900 text-slate-100 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
              <span className="font-mono text-xs text-slate-300">{activeItem?.path ?? 'Loading...'}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="clean-scroll max-h-[420px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
              {loadingFile ? '# Loading file contents...' : fileContent}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
