import { useMemo } from 'react';
import {
  FileSpreadsheet, FileDown, ShieldCheck, Cookie,
  Building2, Users, Sparkles, BarChart3
} from 'lucide-react';
import { colorNota } from '../utils/auditoria';
import {
  calcularMetricasRegionales,
  exportarCSV,
  descargarDossierAsturiasPDF
} from '../utils/exportadores';

export default function PanelEjecutivo({ datos }) {
  const m = useMemo(() => (datos.length ? calcularMetricasRegionales(datos) : null), [datos]);

  if (!m) return null;

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 md:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-5 h-5 text-emerald-400" />
          <div>
            <h2 className="text-base font-semibold text-white">Panel Ejecutivo Regional · Principado de Asturias</h2>
            <p className="text-xs text-slate-400">
              Radiografía agregada de los {m.total} concejos para seguimiento técnico y apoyo a municipios
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => exportarCSV(datos)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" /> Exportar CSV (Excel)
          </button>
          <button
            onClick={() => descargarDossierAsturiasPDF(datos)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition cursor-pointer"
          >
            <FileDown className="w-4 h-4" /> Dossier PDF Asturias
          </button>
        </div>
      </div>

      {/* 5 KPIs REGIONALES */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wide text-slate-400">Índice medio regional</div>
          <div className={`text-2xl font-bold mt-1 ${colorNota(m.mediaGlobal)}`}>{m.mediaGlobal}/100</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{m.total} concejos evaluados</div>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wide text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Correo protegido
          </div>
          <div className="text-2xl font-bold text-white mt-1">{m.pctCorreoOk}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{m.correoOk}/{m.total} con SPF + DMARC</div>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wide text-slate-400 flex items-center gap-1">
            <Cookie className="w-3.5 h-3.5 text-sky-400" /> Sin trackers previos
          </div>
          <div className="text-2xl font-bold text-white mt-1">{m.pctSinTrackers}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{m.sinTrackers}/{m.total} carga limpia</div>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wide text-slate-400 flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5 text-indigo-400" /> Sede en óptimo
          </div>
          <div className="text-2xl font-bold text-white mt-1">{m.pctSedeOk}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{m.sedeOk}/{m.total} sedes óptimas</div>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-slate-950/80 border border-slate-800 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wide text-slate-400 flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-amber-400" /> Urbano vs. Rural
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className={`text-xl font-bold ${colorNota(m.mediaUrbano)}`}>{m.mediaUrbano}</span>
            <span className="text-xs text-slate-500">vs</span>
            <span className={`text-xl font-bold ${colorNota(m.mediaRural)}`}>{m.mediaRural}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            ≥ 10k ({m.nUrbanos}) frente a {'<'} 10k ({m.nRurales})
          </div>
        </div>
      </div>

      {/* POR DÓNDE EMPEZAR EN ASTURIAS (QUICK WINS REGIONALES) */}
      <div className="bg-slate-950/60 border border-slate-800/90 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-400">
          <Sparkles className="w-4 h-4" /> Por dónde empezar en Asturias (mayor impacto con menor esfuerzo)
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          {m.quickWins.map((q, i) => (
            <div key={i} className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-1">
              <div className="text-xs font-semibold text-white">{q.titulo}</div>
              <div className="text-xs text-slate-400">
                Pendiente en <strong className="text-slate-200">{q.concejosAfectados} concejos</strong> · {q.esfuerzo}
              </div>
              <div className="text-[11px] text-emerald-400 font-medium">
                Impacto estimado: +{q.gananciaMedia} pts en la media regional
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
