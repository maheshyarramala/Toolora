import { AlertTriangle, KeyRound } from 'lucide-react';
import { useState } from 'react';
import {
  DevCodeEditor,
  DevCodeOutput,
  DevErrorBanner,
} from '../../components/developer/DevCodePanel';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import {
  decodeJwt,
  SAMPLE_JWT,
  type DecodedJwtResult,
} from '../../services/developer/jwtService';
import type { ToolDefinition } from '../../types/tool';

export default function JwtDecoderTool({ tool }: { tool: ToolDefinition }) {
  const [tokenInput, setTokenInput] = useState('');
  const [decoded, setDecoded] = useState<DecodedJwtResult | null>(null);

  const handleDecode = (value: string = tokenInput) => {
    const result = decodeJwt(value);
    setDecoded(result);
  };

  const expirationTone =
    decoded?.expirationStatus === 'expired'
      ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200'
      : decoded?.expirationStatus === 'active'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-200'
        : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200';

  return (
    <ToolWorkspace
      tool={tool}
      workspaceOverride={
        <div className="space-y-5">
          {/* Prominent Non-Verification Security Warning */}
          <div
            role="note"
            aria-label="JWT signature verification notice"
            className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                Inspection Only — Cryptographic Signature Is NOT Verified
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-900/90 dark:text-amber-300/90">
                This tool Base64URL-decodes the JWT header and payload strictly in browser memory. It does not validate signatures or trust claims, and never saves tokens to localStorage or sends them over the network. Avoid pasting active production secrets or sensitive session tokens into shared computers.
              </p>
            </div>
          </div>

          <DevCodeEditor
            label="Encoded JWT (header.payload.signature)"
            value={tokenInput}
            onChange={(next) => {
              setTokenInput(next);
              if (!next.trim()) {
                setDecoded(null);
              }
            }}
            rows={5}
            placeholder="Paste a JWT token (eyJhbGciOi...) here..."
            onLoadExample={() => {
              setTokenInput(SAMPLE_JWT);
              handleDecode(SAMPLE_JWT);
            }}
            exampleLabel="Load sample JWT"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDecode(tokenInput)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-indigo-700 px-5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              Decode JWT
            </button>
          </div>

          {decoded && !decoded.ok && (
            <DevErrorBanner
              title="Invalid JWT"
              message={decoded.error ?? 'Unable to decode JWT.'}
            />
          )}

          {decoded?.ok && (
            <div className="space-y-5">
              {/* Summary Strip */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Algorithm &amp; Type
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-slate-950 dark:text-white">
                    {decoded.algorithm ?? 'Unknown'} · {decoded.tokenType ?? 'JWT'}
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${expirationTone}`}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
                    Expiration Status
                  </p>
                  <p className="mt-1 text-xs font-semibold">{decoded.expirationSummary}</p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Signature Verification
                  </p>
                  <p className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                    Unverified (inspection only)
                  </p>
                </div>
              </div>

              {/* Decoded Header & Payload */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <DevCodeOutput
                  label="Decoded Header (JSON)"
                  value={decoded.formattedHeader ?? ''}
                  rows={10}
                  downloadFileName="jwt-header.json"
                  downloadMimeType="application/json;charset=utf-8"
                />
                <DevCodeOutput
                  label="Decoded Payload (JSON)"
                  value={decoded.formattedPayload ?? ''}
                  rows={10}
                  downloadFileName="jwt-payload.json"
                  downloadMimeType="application/json;charset=utf-8"
                />
              </div>

              {/* Timestamp Claims Table */}
              {(decoded.claims?.iat || decoded.claims?.nbf || decoded.claims?.exp) && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Parsed Timestamp Claims
                  </h2>
                  <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                    {decoded.claims.iat && (
                      <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
                        <dt className="font-semibold text-slate-700 dark:text-slate-300">
                          Issued At (iat)
                        </dt>
                        <dd className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                          {decoded.claims.iat.iso}
                        </dd>
                        <dd className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Local: {decoded.claims.iat.local}
                        </dd>
                      </div>
                    )}
                    {decoded.claims.nbf && (
                      <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
                        <dt className="font-semibold text-slate-700 dark:text-slate-300">
                          Not Before (nbf)
                        </dt>
                        <dd className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                          {decoded.claims.nbf.iso}
                        </dd>
                        <dd className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Local: {decoded.claims.nbf.local}
                        </dd>
                      </div>
                    )}
                    {decoded.claims.exp && (
                      <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
                        <dt className="font-semibold text-slate-700 dark:text-slate-300">
                          Expires At (exp)
                        </dt>
                        <dd className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                          {decoded.claims.exp.iso}
                        </dd>
                        <dd className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Local: {decoded.claims.exp.local}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}

              {/* Raw Signature Segment */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Raw Signature Segment (Unverified)
                </p>
                <p className="mt-2 break-all rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                  {decoded.rawSignature || '(empty signature segment)'}
                </p>
              </div>
            </div>
          )}
        </div>
      }
    />
  );
}
