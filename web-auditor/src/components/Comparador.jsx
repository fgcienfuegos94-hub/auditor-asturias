import { useEffect, useMemo, useState } from 'react';
import { Scale, Plus, X, ExternalLink } from 'lucide-react';
import { badgeEstado, colorNota } from '../utils/auditoria';
import { obtenerMetaConcejo, formatearPoblacion } from '../data/concejosMeta';

export default function Comparador({ datos, onSeleccionar }) {
  const [seleccionados, setSeleccionados] = useState([]);

  const ordenados = useMemo(
    () => [...datos].sort((a, b) => a.municipio.localeCompare(b.municipio, 'es')),
    [datos]
  );

  const porDominio = useMemo(() => {
    const m = {};
    datos.forEach((d) => { m[d.dominio] = d; });
    return m;
  }, [datos]);

  useEffect(() => {
    if (datos.length >= 2 && seleccionados.length === 0) {
      const def1 = porDominio['ayto-siero.es']?.dominio || datos[0].dominio;
      const def2 = porDominio['oviedo.es']?.dominio || datos[1].dominio;
      setSeleccionados([def1, def2]);
    }
  }, [datos, porDominio, seleccionados.length]);

  const items = seleccionados.map((dom) => porDominio[dom]).filter(Boolean);

  const cambiarSlot = (idx, nuevoDom) => {
    setSeleccionados((prev) => prev.map((v, i) => (i === idx ? nuevoDom : v)));
  };

  const anadirTercero = () => {
    if (seleccionados.length >= 3) return;
    const candidato =
      porDominio['langreo.as']?.dominio ||
      ordenados.find((d) => !seleccionados.includes(d.dominio))?.dominio;
    if (candidato) setSeleccionados((prev) => [...prev, candidato]);
  };

  const quitarSlot = (idx) => {
    if (seleccionados.length <= 2) return;
    setSeleccionados((prev) => prev.filter((_, i) => i !== idx));
  };

  const filas = [
    {
      label: 'Comarca y población (INE)',
      render: (a) => {
        const meta = obtenerMetaConcejo(a.dominio);
        return (
          <div className="text-xs">
            <div className="text-slate-200 font-medium">{meta.comarca}</div>
            <div className="text-slate-400">{formatearPoblacion(meta.poblacion)}</div>
          </div>
        );
      },
    },
    {
      label: 'Correo (SPF / DMARC)',
      render: (a) => {
        const b = badgeEstado(a.dns?.estado);
        return (
          <div className="space-y-1">
            <span className={`inline-block px-2 py-0.5 rounded-full text-xs border ${b.clase}`}>{b.texto}</span>
            <div className="text-xs text-slate-400">
              SPF: {a.dns?.spf ? 'Sí' : 'No'} · DMARC: {a.dns?.politica_dmarc || 'ninguna'}
            </div>
          </div>
        );
      },
    },
    {
      label: 'DNSSEC',
      render: (a) => (
        <span className={`text-xs font-medium ${a.dns?.dnssec ? 'text-emerald-400' : 'text-slate-400'}`}>
          {typeof a.dns?.dnssec === 'boolean' ? (a.dns.dnssec ? 'Activo (firmado)' : 'No activado') : 'Pendiente v2.0'}
        </span>
      ),
    },
    {
      label: 'Privacidad y trackers previos',
      render: (a) => {
        const b = badgeEstado(a.web?.estado_privacidad);
        const pc = a.web?.prueba_cookies;
        return (
          <div className="space-y-1">
            <span className={`inline-block px-2 py-0.5 rounded-full text-xs border ${b.clase}`}>{b.texto}</span>
            <div className="text-xs text-slate-400">
              {a.web?.trackers?.length || 0} trackers · {a.web?.cookies_previas?.length || 0} cookies
            </div>
            {pc && (
              <div className="text-[11px] text-slate-400">
                Botón rechazar: {pc.tiene_boton_rechazar ? (pc.respeta_rechazo ? 'Sí (respeta)' : 'Sí (ignora)') : 'No en 1ª capa'}
              </div>
            )}
          </div>
        );
      },
    },
    {
      label: 'Cabeceras HTTP (de 4)',
      render: (a) => {
        const c = a.web?.cabeceras || {};
        const n = Object.values(c).filter(Boolean).length;
        const b = badgeEstado(a.web?.estado_cabeceras);
        return (
          <div className="space-y-1">
            <span className={`inline-block px-2 py-0.5 rounded-full text-xs border ${b.clase}`}>{n}/4 activas</span>
            <div className="text-[11px] text-slate-400">
              {[c.hsts && 'HSTS', c.csp && 'CSP', c.x_frame && 'X-Frame', c.x_content_type && 'NoSniff'].filter(Boolean).join(', ') || 'Ninguna'}
            </div>
          </div>
        );
      },
    },
    {
      label: 'Sede Electrónica',
      render: (a) => {
        const b = badgeEstado(a.sede?.estado || 'mejorable');
        return (
          <div className="space-y-1">
            <span className={`inline-block px-2 py-0.5 rounded-full text-xs border ${b.clase}`}>{b.texto}</span>
            <div className="text-xs text-slate-400">{a.sede?.plataforma || 'No localizada'}</div>
          </div>
        );
      },
    },
    {
      label: 'Accesibilidad (Lighthouse + RD 1112)',
      render: (a) => (
        <div className="space-y-1 text-xs">
          <div className="text-slate-200 font-medium">
            Móvil: {a.pagespeed?.accesibilidad != null ? `${a.pagespeed.accesibilidad}/100` : 'Sin datos'}
          </div>
          {a.accesibilidad_legal && (
            <div className="text-slate-400">
              Declaración: {a.accesibilidad_legal.http_ok ? `OK (${a.accesibilidad_legal.anio_revision || 'sin año'})` : 'Falta / Error'}
            </div>
          )}
        </div>
      ),
    },
    {
      label: 'HTTPS y protocolos TLS',
      render: (a) => {
        const b = badgeEstado(a.ssl?.estado);
        const obs = a.ssl?.tls_obsoletos || [];
        return (
          <div className="space-y-1">
            <span className={`inline-block px-2 py-0.5 rounded-full text-xs border ${b.clase}`}>{b.texto}</span>
            <div className="text-xs text-slate-400">
              {a.ssl?.valido ? `${a.ssl.dias_restantes} días (${a.ssl.tls_version || 'HTTPS'})` : 'Error SSL'}
            </div>
            {obs.length > 0 && <div className="text-[11px] text-amber-400">Acepta {obs.join(', ')}</div>}
          </div>
        );
      },
    },
    {
      label: 'Tecnología y security.txt',
      render: (a) => (
        <div className="space-y-1 text-xs text-slate-300">
          <div>CMS: {a.web?.tecnologia?.cms || 'Pendiente v2.0'}</div>
          <div className="text-slate-400">Servidor: {a.web?.tecnologia?.servidor_tipo || 'N/D'}</div>
          {a.security_txt && (
            <div className={a.security_txt.presente ? 'text-emerald-400' : 'text-slate-500'}>
              security.txt: {a.security_txt.presente ? 'Publicado' : 'No'}
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-semibold text-white">Comparador Cara a Cara</h2>
              <p className="text-xs text-slate-400">Enfrenta 2 o 3 concejos pilar por pilar para ver diferencias reales</p>
            </div>
          </div>

          {seleccionados.length < 3 && (
            <button
              onClick={anadirTercero}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Añadir 3º concejo
            </button>
          )}
        </div>

        <div className={`grid gap-3 ${seleccionados.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          {seleccionados.map((dom, idx) => {
            const ayto = porDominio[dom];
            return (
              <div key={idx} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <select
                    value={dom}
                    onChange={(e) => cambiarSlot(idx, e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {ordenados.map((c) => (
                      <option key={c.dominio} value={c.dominio}>
                        {c.municipio} ({c.score}/100)
                      </option>
                    ))}
                  </select>
                  {seleccionados.length > 2 && (
                    <button
                      onClick={() => quitarSlot(idx)}
                      className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                      title="Quitar concejo"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {ayto && (
                  <div className="flex items-center justify-between">
                    <span className={`text-2xl font-bold ${colorNota(ayto.score)}`}>{ayto.score}/100</span>
                    <button
                      onClick={() => onSeleccionar(ayto)}
                      className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:underline cursor-pointer"
                    >
                      Abrir informe <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {items.length >= 2 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[600px]">
            <thead className="bg-slate-950/70 border-b border-slate-800 text-slate-400">
              <tr>
                <th className="p-4 w-52">Pilar analizado</th>
                {items.map((a) => (
                  <th key={a.dominio} className="p-4 text-white font-semibold">
                    {a.municipio}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filas.map((fila) => (
                <tr key={fila.label} className="hover:bg-slate-800/30">
                  <td className="p-4 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {fila.label}
                  </td>
                  {items.map((a) => (
                    <td key={a.dominio} className="p-4 align-top">
                      {fila.render(a)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
