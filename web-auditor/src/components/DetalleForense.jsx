import { useEffect, useMemo, useState } from 'react';
import {
  Mail, Cookie, Lock, ExternalLink, FileDown, Building2, Gauge,
  ShieldAlert, ChevronDown, ChevronUp, History, TrendingUp, TrendingDown,
  Copy, Check, FileText, Server, ShieldCheck, X, ClipboardCheck
} from 'lucide-react';
import {
  badgeEstado, colorNota, nivelMadurez, estiloSeveridad, fillMapa,
  generarHallazgos, generarTextoInstancia, descargarPDF
} from '../utils/auditoria';
import { obtenerMetaConcejo, formatearPoblacion } from '../data/concejosMeta';

function BadgeDelta({ delta }) {
  if (!delta) return null;
  if (delta > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
        <TrendingUp className="w-3 h-3" /> +{delta}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
      <TrendingDown className="w-3 h-3" /> {delta}
    </span>
  );
}

function EvolucionConcejo({ registro, ayto }) {
  const puntos = registro?.puntos || [];

  if (puntos.length <= 1) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-slate-400" />
          <span>
            <strong className="text-slate-200">Evolución histórica:</strong> primera captura registrada ({ayto.score}/100). La gráfica semanal y el registro de cambios aparecerán a partir del próximo escaneo.
          </span>
        </div>
      </div>
    );
  }

  const W = 520, H = 110, PAD_X = 24, PAD_Y = 16;
  const pasoX = (W - PAD_X * 2) / Math.max(1, puntos.length - 1);
  const coords = puntos.map((p, i) => ({
    ...p,
    x: PAD_X + i * pasoX,
    y: PAD_Y + ((100 - p.score) / 100) * (H - PAD_Y * 2),
  }));
  const linea = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const eventosPropios = [...puntos].reverse().filter((p) => p.delta !== 0 || (p.cambios && p.cambios.length > 0));

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-emerald-400" />
          <h3 className="font-semibold text-sm text-white">Evolución histórica ({puntos.length} capturas)</h3>
        </div>
        <BadgeDelta delta={ayto.delta} />
      </div>

      <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28 overflow-visible">
          {[25, 50, 75].map((ref) => {
            const yRef = PAD_Y + ((100 - ref) / 100) * (H - PAD_Y * 2);
            return (
              <line key={ref} x1={PAD_X} x2={W - PAD_X} y1={yRef} y2={yRef} stroke="#1e293b" strokeDasharray="3 3" />
            );
          })}
          <path d={linea} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinejoin="round" />
          {coords.map((c, idx) => (
            <g key={idx}>
              <circle cx={c.x} cy={c.y} r="4" fill={fillMapa(c.score, true)} stroke="#020617" strokeWidth="1.5" />
              <text x={c.x} y={c.y - 8} textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="600">
                {c.score}
              </text>
            </g>
          ))}
        </svg>
        <div className="flex justify-between text-[11px] text-slate-500 mt-1 px-2">
          <span>{puntos[0].fecha}</span>
          <span>{puntos[puntos.length - 1].fecha}</span>
        </div>
      </div>

      {eventosPropios.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Cambios registrados</h4>
          <ul className="space-y-2 text-xs">
            {eventosPropios.slice(0, 5).map((ev, i) => (
              <li key={i} className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-medium">{ev.fecha}</span>
                  <BadgeDelta delta={ev.delta} />
                </div>
                {ev.cambios?.map((c, j) => (
                  <span key={j} className="text-slate-200">• {c}</span>
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function ModalInstancia({ ayto, onCerrar }) {
  const [copiado, setCopiado] = useState(false);
  const texto = useMemo(() => generarTextoInstancia(ayto), [ayto]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Sin acción si el navegador restringe el portapapeles
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-semibold text-white text-sm">Escrito de Instancia General (Ley 39/2015)</h3>
              <p className="text-xs text-slate-400">Listo para copiar y presentar en el Registro Electrónico de {ayto.municipio}</p>
            </div>
          </div>
          <button onClick={onCerrar} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-3">
          <textarea
            readOnly
            value={texto}
            rows={15}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-200 leading-relaxed focus:outline-none"
          />
          <p className="text-[11px] text-slate-400">
            Consejo: revisa y adapta el texto con tus datos personales en el formulario de la Sede Electrónica antes de firmar.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-slate-800 bg-slate-950/60">
          {ayto.sede?.detectada ? (
            <a
              href={ayto.sede.url || `https://${ayto.sede.dominio}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition"
            >
              Abrir Sede de {ayto.municipio} <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <span className="text-xs text-slate-500">Sede electrónica no localizada automáticamente</span>
          )}

          <button
            onClick={copiar}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition cursor-pointer"
          >
            {copiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copiado ? 'Escrito copiado' : 'Copiar escrito'}
          </button>
        </div>
      </div>
    </div>
  );
}

function FichaForense({ hallazgo, dominio, forzarAbierto }) {
  const [abierto, setAbierto] = useState(false);
  const [copiadoSnippet, setCopiadoSnippet] = useState(false);

  useEffect(() => {
    setAbierto(forzarAbierto);
  }, [forzarAbierto]);

  const sev = estiloSeveridad[hallazgo.severidad] || estiloSeveridad.baja;

  const copiarSnippet = async () => {
    if (!hallazgo.snippetServidor) return;
    try {
      await navigator.clipboard.writeText(hallazgo.snippetServidor);
      setCopiadoSnippet(true);
      setTimeout(() => setCopiadoSnippet(false), 2000);
    } catch {
      // Sin acción si clipboard falla
    }
  };

  return (
    <div className="bg-slate-900/40">
      <button
        onClick={() => setAbierto((v) => !v)}
        className="w-full text-left px-6 py-4 hover:bg-slate-800/40 transition cursor-pointer grid grid-cols-1 lg:grid-cols-12 gap-3 items-center"
      >
        <div className="lg:col-span-2 flex flex-wrap items-center gap-1.5">
          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${sev.clase}`}>
            {sev.label}
          </span>
          {hallazgo.codigoNorma && (
            <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-950 text-slate-300 border border-slate-700">
              {hallazgo.codigoNorma}
            </span>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="font-semibold text-sm text-slate-100">{hallazgo.titulo}</div>
          <div className="text-xs text-slate-400 mt-0.5">{hallazgo.subtituloNorma}</div>
        </div>

        <div className="lg:col-span-3 text-xs text-slate-400 truncate">{dominio}</div>

        <div className="lg:col-span-2 flex items-center lg:justify-end gap-1.5 text-xs font-medium text-emerald-400">
          <span>{abierto ? 'Ocultar detalle' : 'Ver prueba y solución'}</span>
          {abierto ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {abierto && (
        <div className="px-6 pb-6 pt-4 border-t border-slate-800/70 bg-slate-950/60">
          <div className="grid md:grid-cols-2 gap-4 text-sm leading-relaxed">
            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">1. Qué es</h4>
              <p className="text-slate-200">{hallazgo.queEs}</p>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">2. Por qué importa</h4>
              <p className="text-slate-200">{hallazgo.porQueImporta}</p>
            </div>

            <div className="md:col-span-2 bg-slate-900/70 border border-slate-800/80 rounded-xl p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">3. La norma</h4>
              <p className="text-slate-300">{hallazgo.laNorma}</p>
            </div>

            <div className="md:col-span-2 bg-slate-900/70 border border-slate-800/80 rounded-xl p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">4. La prueba</h4>
              <p className="font-semibold text-white">{hallazgo.pruebaTitulo}</p>
              <p className="text-xs text-slate-400">{hallazgo.pruebaContexto}</p>
              <div className="pt-1">
                <span className="text-xs font-medium text-slate-400 block mb-1.5">Captura literal del servidor:</span>
                <pre className="bg-slate-950 border border-slate-800 p-3.5 rounded-lg text-xs font-mono text-slate-200 overflow-x-auto whitespace-pre-wrap break-all">
                  {hallazgo.capturaLiteral}
                </pre>
              </div>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">5. Compruébalo tú</h4>
              <p className="text-slate-300">{hallazgo.compruebaloTu}</p>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4 space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-400">6. Cómo se arregla</h4>
              <p className="text-slate-100 font-medium">{hallazgo.comoSeArregla}</p>

              {hallazgo.snippetServidor && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-emerald-300">
                      Configuración lista para {hallazgo.servidorEtiqueta || 'servidor'}:
                    </span>
                    <button
                      onClick={copiarSnippet}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                    >
                      {copiadoSnippet ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copiadoSnippet ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <pre className="bg-slate-950 border border-emerald-500/25 p-3 rounded-lg text-xs font-mono text-emerald-200 overflow-x-auto whitespace-pre-wrap">
                    {hallazgo.snippetServidor}
                  </pre>
                </div>
              )}

              <p className="text-xs text-emerald-300/90"><strong>Así queda bien:</strong> {hallazgo.asiQuedaBien}</p>
              <p className="text-xs text-slate-400"><strong>Dónde se toca:</strong> {hallazgo.dondeSeToca}</p>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">7. Esfuerzo y prioridad</h4>
              <p className="text-slate-300">{hallazgo.esfuerzoPrioridad}</p>
            </div>

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">8. Lo que no dice y lo que no se pudo mirar</h4>
              <p className="text-slate-400 text-xs">{hallazgo.loQueNoDice}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DetalleForense({ ayto, registroHistorico }) {
  const [abrirTodos, setAbrirTodos] = useState(false);
  const [verInstancia, setVerInstancia] = useState(false);

  const hallazgos = useMemo(() => generarHallazgos(ayto), [ayto]);
  const meta = useMemo(() => obtenerMetaConcejo(ayto.dominio), [ayto.dominio]);
  const nivel = useMemo(() => nivelMadurez(ayto.score), [ayto.score]);
  const porPanel = (clave) => hallazgos.filter((h) => h.panel === clave);

  const urlWebReal = ayto.url_real || (ayto.web?.url_final?.startsWith('http') ? ayto.web.url_final : `https://${ayto.dominio}`);
  const domReal = ayto.dominio_real || ayto.dominio;
  const tec = ayto.web?.tecnologia || null;
  const prov = ayto.proveedores || null;

  const estadoCodSSL = !ayto.ssl.valido || (ayto.web.librerias || []).some((l) => l.estado === 'critico')
    ? 'critico'
    : ayto.ssl.estado !== 'ok' || (ayto.web.librerias || []).some((l) => l.estado === 'mejorable')
      ? 'mejorable'
      : 'ok';

  const itemsOblig = porPanel('obligaciones');
  const estadoOblig = itemsOblig.length === 0
    ? 'sin_datos'
    : itemsOblig.some((h) => h.severidad === 'alta')
      ? 'critico'
      : itemsOblig.some((h) => h.severidad === 'media' || h.severidad === 'baja')
        ? 'mejorable'
        : 'ok';

  const cabSedeActivas = ayto.sede?.web?.cabeceras
    ? Object.values(ayto.sede.web.cabeceras).filter(Boolean).length
    : null;

  const paneles = [
    {
      clave: 'correo',
      titulo: '1. Seguridad del Correo y DNS (SPF, DMARC, DNSSEC, IPv6, CAA)',
      icono: Mail,
      estado: ayto.dns.estado,
      resumen: `SPF: ${ayto.dns.politica_spf || (ayto.dns.spf ? 'Presente' : 'Ausente')} · DMARC: ${ayto.dns.politica_dmarc || 'ninguna'}${typeof ayto.dns.dnssec === 'boolean' ? ` · DNSSEC: ${ayto.dns.dnssec ? 'Sí' : 'No'}` : ''}`,
    },
    {
      clave: 'privacidad',
      titulo: '2. Cookies, Botón Rechazar y Trackers (Portada)',
      icono: Cookie,
      estado: ayto.web.estado_privacidad,
      resumen: `${ayto.web.trackers?.length || 0} trackers previos · ${ayto.web.cookies_previas?.length || 0} cookies iniciales${ayto.web.prueba_cookies ? ` · Botón rechazar: ${ayto.web.prueba_cookies.tiene_boton_rechazar ? 'Sí' : 'No'}` : ''}`,
    },
    {
      clave: 'cabeceras',
      titulo: '3. Cabeceras de Seguridad HTTP y Endurecimiento',
      icono: ShieldAlert,
      estado: ayto.web.estado_cabeceras,
      resumen: `${Object.values(ayto.web.cabeceras || {}).filter(Boolean).length}/4 cabeceras defensivas activas${tec?.fugas_version?.length ? ` · ${tec.fugas_version.length} fuga(s) de versión` : ''}`,
    },
    {
      clave: 'sede',
      titulo: '4. Sede Electrónica (SSL, Cabeceras y Privacidad)',
      icono: Building2,
      estado: ayto.sede?.estado || 'mejorable',
      plataforma: ayto.sede?.plataforma,
      enlaceExterno: ayto.sede?.detectada ? (ayto.sede.url || `https://${ayto.sede.dominio}`) : null,
      resumen: ayto.sede?.detectada
        ? `${ayto.sede.dominio} · ${cabSedeActivas != null ? `Cabeceras: ${cabSedeActivas}/4 · Trackers: ${ayto.sede.web?.trackers?.length || 0}` : 'SSL comprobado'}`
        : 'Sede no localizada automáticamente',
    },
    {
      clave: 'pagespeed',
      titulo: '5. Accesibilidad (Google Lighthouse y RD 1112/2018)',
      icono: Gauge,
      estado: ayto.pagespeed?.estado || 'sin_datos',
      resumen: ayto.pagespeed?.accesibilidad != null
        ? `Accesibilidad: ${ayto.pagespeed.accesibilidad}/100 · Rendimiento móvil: ${ayto.pagespeed.rendimiento}/100`
        : 'Sin datos de Google PageSpeed en esta captura (no penaliza el índice)',
    },
    {
      clave: 'codigo_ssl',
      titulo: '6. Certificado HTTPS, Protocolos TLS, Librerías y security.txt',
      icono: Lock,
      estado: estadoCodSSL,
      resumen: ayto.ssl.redireccion_sin_certificado
        ? `SSL: Web real válida (${ayto.ssl.dias_restantes} días) · Redirección sin certificado · Librerías: ${ayto.web.librerias?.length || 0}`
        : `SSL: ${ayto.ssl.valido ? `${ayto.ssl.dias_restantes} días (${ayto.ssl.tls_version || 'HTTPS'})` : 'Error'} · Librerías: ${ayto.web.librerias?.length || 0}`,
    },
    {
      clave: 'obligaciones',
      titulo: '7. Obligaciones Municipales, Formularios y Superficie Pasiva (crt.sh)',
      icono: ClipboardCheck,
      estado: estadoOblig,
      resumen: ayto.obligaciones_legales || ayto.web?.formularios
        ? `Formularios: ${(ayto.web?.formularios?.total || 0) + (ayto.sede?.web?.formularios?.total || 0)} · Transparencia: ${ayto.obligaciones_legales?.transparencia?.http_ok ? 'OK' : 'No loc.'} · Canal Ético: ${ayto.obligaciones_legales?.canal_etico?.http_ok ? 'OK' : 'No loc.'}${ayto.subdominios_pasivos?.disponible ? ` · Subdominios: ${ayto.subdominios_pasivos.total}` : ''}`
        : 'Disponible tras ejecutar la próxima captura del motor v3.0',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-bold">{ayto.municipio}</h2>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${nivel.clase}`}>
              {nivel.texto}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300 border border-slate-700">
              {meta.comarca} · {formatearPoblacion(meta.poblacion)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400 mt-1.5">
            <a
              href={urlWebReal}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 hover:underline font-medium"
            >
              {domReal}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {domReal !== ayto.dominio && <span className="text-xs text-slate-500">(vía {ayto.dominio})</span>}
            <span>· Captura del {ayto.fecha}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-right mr-2">
            <div className="text-xs text-slate-400">Índice de Madurez</div>
            <div className="flex items-center justify-end gap-2">
              <div className={`text-3xl font-bold ${colorNota(ayto.score)}`}>{ayto.score}/100</div>
              <BadgeDelta delta={ayto.delta} />
            </div>
          </div>
          <button
            onClick={() => setAbrirTodos((v) => !v)}
            className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-medium transition cursor-pointer"
          >
            {abrirTodos ? 'Plegar todo' : 'Desplegar todo'}
          </button>
          <button
            onClick={() => setVerInstancia(true)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs sm:text-sm font-medium transition cursor-pointer"
          >
            <FileText className="w-4 h-4" /> Instancia (Ley 39/2015)
          </button>
          <button
            onClick={() => descargarPDF(ayto)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs sm:text-sm font-medium transition cursor-pointer"
          >
            <FileDown className="w-4 h-4" /> PDF Técnico
          </button>
        </div>
      </div>

      {/* RADIOGRAFÍA TÉCNICA PASIVA E INSIGNIAS AVANZADAS */}
      {(tec || prov || ayto.security_txt) && (
        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-emerald-400" /> Tecnología Web
            </div>
            <div className="font-semibold text-sm text-white mt-1">{tec?.cms || 'No identificado'}</div>
            <div className="text-xs text-slate-400">Servidor: {tec?.servidor_tipo || 'Genérico'}</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] uppercase tracking-wide text-slate-400">Proveedor DNS / Hosting</div>
            <div className="font-semibold text-sm text-white mt-1 truncate">{prov?.proveedor_dns || 'N/D'}</div>
            <div className="text-xs text-slate-400 truncate">{prov?.proveedor_hosting || 'N/D'}</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] uppercase tracking-wide text-slate-400">Cifrado TLS</div>
            <div className="font-semibold text-sm text-white mt-1">{ayto.ssl?.tls_version || 'HTTPS'}</div>
            <div className={`text-xs ${(ayto.ssl?.tls_obsoletos || []).length ? 'text-amber-400' : 'text-emerald-400'}`}>
              {(ayto.ssl?.tls_obsoletos || []).length
                ? `Acepta ${ayto.ssl.tls_obsoletos.join(', ')}`
                : 'Sin TLS 1.0/1.1 detectado'}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" /> Nivel Avanzado
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1.5 text-[11px]">
              <span className={`px-2 py-0.5 rounded-md border ${ayto.dns?.dnssec ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-slate-950 text-slate-500 border-slate-800'}`}>
                DNSSEC: {ayto.dns?.dnssec ? 'Sí' : 'No'}
              </span>
              <span className={`px-2 py-0.5 rounded-md border ${ayto.security_txt?.presente ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-slate-950 text-slate-500 border-slate-800'}`}>
                security.txt: {ayto.security_txt?.presente ? 'Sí' : 'No'}
              </span>
              {typeof ayto.dns?.ipv6 === 'boolean' && (
                <span className={`px-2 py-0.5 rounded-md border ${ayto.dns.ipv6 ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-slate-950 text-slate-500 border-slate-800'}`}>
                  IPv6: {ayto.dns.ipv6 ? 'Sí' : 'No'}
                </span>
              )}
              {Array.isArray(ayto.dns?.caa) && (
                <span className={`px-2 py-0.5 rounded-md border ${ayto.dns.caa.length ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-slate-950 text-slate-500 border-slate-800'}`}>
                  CAA: {ayto.dns.caa.length ? 'Sí' : 'No'}
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      <EvolucionConcejo registro={registroHistorico} ayto={ayto} />

      <div className="space-y-5">
        {paneles.map((p) => {
          const Icono = p.icono;
          const b = badgeEstado(p.estado);
          const items = porPanel(p.clave);

          return (
            <section key={p.clave} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-slate-800/80 text-slate-300">
                    <Icono className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-base text-white">{p.titulo}</h3>
                      {p.plataforma && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                          {p.plataforma}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{p.resumen}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {p.enlaceExterno && (
                    <a
                      href={p.enlaceExterno}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition"
                    >
                      Abrir Sede <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <span className={`px-3 py-1 rounded-full text-xs font-medium border ${b.clase}`}>{b.texto}</span>
                </div>
              </div>

              <div className="divide-y divide-slate-800/80">
                {items.length > 0 ? (
                  items.map((h) => (
                    <FichaForense
                      key={h.id}
                      hallazgo={h}
                      dominio={h.dominioMostrado || domReal}
                      forzarAbierto={abrirTodos}
                    />
                  ))
                ) : (
                  <div className="p-5 text-sm text-slate-400">
                    Sin datos en esta captura (se completará automáticamente en el próximo ciclo de escaneo).
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {verInstancia && <ModalInstancia ayto={ayto} onCerrar={() => setVerInstancia(false)} />}
    </div>
  );
}
