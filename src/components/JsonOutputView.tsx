import React, { useState } from 'react';
import { Check, Code2, Copy, Download } from 'lucide-react';
import { CreatorAnalysisResult } from '../types/creator';

interface JsonOutputViewProps {
  result: CreatorAnalysisResult;
}

export const JsonOutputView: React.FC<JsonOutputViewProps> = ({ result }) => {
  const [copied, setCopied] = useState(false);

  const formattedJson = JSON.stringify(result, null, 2);

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(formattedJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([formattedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reelchitra-analysis.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Mobile App JSON Payload
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Clean JSON returned directly by <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">POST /api/analyze</code> for easy mobile rendering.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span className="text-emerald-700">Copied JSON</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy JSON</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download .json</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-xs font-mono text-slate-400">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-orange-500" aria-hidden="true" />
            <span>application/json</span>
          </div>
          <span className="tabular-nums">{formattedJson.length.toLocaleString()} bytes</span>
        </div>
        <pre className="max-h-[640px] overflow-auto p-5 text-xs sm:text-sm leading-relaxed font-mono text-slate-100">
          <code>{formattedJson}</code>
        </pre>
      </div>
    </section>
  );
};
