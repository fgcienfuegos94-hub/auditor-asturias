import { useMemo, useState } from 'react';
import { Server, Globe, Building2, Layers, AlertTriangle } from 'lucide-react';
import { colorNota } from '../utils/auditoria';

const DIMENSIONES = [
  { id: 'sede', label: 'Sede Electrónica', icono: Building2 },
  { id: 'dns', label: 'Proveedor DNS', icono: Globe },
  { id: 'cms', label: 'Gestor Web (CMS)', icono: Layers },
  { id: 'servidor', label: 'Servidor / Hosting', icono: Server },
];

function extraerClave(ayto, dim) {
  if (dim === 'sede') return ayto.sede?.plataforma || 'Sin sede detectada';
  if (dim === 'dns') return ayto.proveedores?.proveedor_dns || 'Pendiente de escaneo v2.0';
  if (dim === 'cms') return ayto.web?.tecnologia?.cms || 'Pendiente de escaneo v2.0';
  return ayto.web?.tecnologia?.servidor_tipo || ayto.proveedores?.proveedor_hosting || 'Pendiente de escaneo v2.0';
}

export default function Proveedores({ datos, onSeleccionar }) {
  const [dimension, setDimension] = useState('sede');

  const tieneDatosV2 = useMemo(
    () => datos.some((d) => d.proveedores || d.web?.tecnologia),
    [datos]
  );

  const grupos = useMemo(() => {
    const mapa = {};
    datos.forEach((ayto) => {
      const clave = extraerClave(ayto, dimension);
      if (!mapa[clave]) {
        mapa[clave] = {
          nombre: clave,
          concejos: [],
          sumaScore: 0,
          sinHsts: 0,
          sinCsp: 0,
          conTrackers: 0,
          sedeCritica: 0,
        };
      }
      const g = mapa[clave];
      g.concejos.push(ayto);
      g.sumaScore += ayto.score || 0;
      if (!ayto.web?.cabeceras?.hsts) g.sinHsts++;
      if (!ayto.web?.cabeceras?.csp) g.sinCsp++;
      if ((ayto.web?.trackers || []).length > 0) g.conTrackers++;
      if (ayto.sede?.estado === 'critico') g.sedeCritica++;
    });

    return Object.values(mapa)
      .map((g) => ({
        ...g,
        media: Math.round(g.sumaScore / g.concejos.length),
        concejos: g.concejos.sort((a, b) => b.score - a.score),
      }))
      .sort((a, b) => b.concejos.length - a.concejos.length);
  }, [datos, dimension]);

  return (
    <div className="space-y-5">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Radiografía de Proveedores ("Efecto dominó")</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Agrupa los concejos que comparten tecnología o proveedor para detectar fallos sistémicos que se corrigen en bloque.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 bg-slate-950 border border-slate-800 rounded-xl p-1">
            {DIMENSIONES.map((d) => {
              const Icono = d.icono;
              return (
                <button
                  key={d.id}
                  onClick={() => setDimension(d.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    dimension === d.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icono className="w-3.5 h-3.5" /> {d.label}
                </button>
              );
            })}
          </div>
        </div>

        {!tieneDatosV2 && dimension !== 'sede' && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>
              Esta vista usa los nuevos campos de DNS, CMS y Servidor de la v2.0. Aparecerán rellenos en cuanto se ejecute el próximo escaneo en GitHub Actions (mientras tanto ya puedes explorar <strong>Sede Electrónica</strong>).
            </span>
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {grupos.map((g) => (
          <article key={g.nombre} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-base text-white">{g.nombre}</h3>
                  <p className="text-xs text-slate-400">
                    {g.concejos.length} {g.concejos.length === 1 ? 'concejo' : 'concejos'} ({Math.round((g.concejos.length / Math.max(1, datos.length)) * 100)} % del total)
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Nota media</div>
                  <div className={`text-xl font-bold ${colorNota(g.media)}`}>{g.media}/100</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-[11px]">
                {g.conTrackers > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/25">
                    {g.conTrackers}/{g.concejos.length} con trackers previos
                  </span>
                )}
                {g.sinHsts > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/25">
                    {g.sinHsts}/{g.concejos.length} sin HSTS
                  </span>
                )}
                {g.sinCsp > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/25">
                    {g.sinCsp}/{g.concejos.length} sin CSP
                  </span>
                )}
                {dimension === 'sede' && g.sedeCritica > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/25">
                    {g.sedeCritica}/{g.concejos.length} sede en crítico
                  </span>
                )}
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-3">
              <div className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold mb-2">
                Concejos incluidos (pulsa para auditar)
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                {g.concejos.map((c) => (
                  <button
                    key={c.dominio}
                    onClick={() => onSeleccionar(c)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs transition cursor-pointer"
                  >
                    <span className="text-slate-200">{c.municipio}</span>
                    <span className={`font-bold ${colorNota(c.score)}`}>{c.score}</span>
                  </button>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
