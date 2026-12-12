import { useEffect, useMemo, useState } from 'react';
import {
  Shield, ArrowLeft, Search, List, History, Server,
  Scale, BookOpen, TrendingUp, TrendingDown, Minus
} from 'lucide-react';
import PanelEjecutivo from './components/PanelEjecutivo';
import MapaAsturias from './components/MapaAsturias';
import Proveedores from './components/Proveedores';
import Comparador from './components/Comparador';
import Metodologia from './components/Metodologia';
import DetalleForense from './components/DetalleForense';
import { badgeEstado, colorNota, nivelMadurez } from './utils/auditoria';
import {
  TRAMOS_POBLACION, COMARCAS_ASTURIAS,
  obtenerMetaConcejo, obtenerTramoPoblacion, formatearPoblacion
} from './data/concejosMeta';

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

export default function App() {
  const [datos, setDatos] = useState([]);
  const [historico, setHistorico] = useState({ concejos: {}, eventos: [] });
  const [geojson, setGeojson] = useState(null);
  const [pestana, setPestana] = useState('directorio');
  const [busqueda, setBusqueda] = useState('');
  const [tramo, setTramo] = useState('todos');
  const [comarca, setComarca] = useState('Todas');
  const [orden, setOrden] = useState('alfabetico');
  const [seleccionado, setSeleccionado] = useState(null);

  useEffect(() => {
    fetch('/ranking_asturias.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((json) => setDatos(json))
      .catch(console.error);

    fetch('/historico_asturias.json')
      .then((res) => (res.ok ? res.json() : { concejos: {}, eventos: [] }))
      .then((json) => setHistorico(json))
      .catch(() => {});

    fetch('/asturias_concejos.geojson')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => setGeojson(json))
      .catch(() => {});
  }, []);

  const porDominio = useMemo(() => {
    const m = {};
    datos.forEach((d) => { m[d.dominio] = d; });
    return m;
  }, [datos]);

  const filtrados = useMemo(() => {
    const base = datos.filter((d) => {
      const meta = obtenerMetaConcejo(d.dominio);
      const q = busqueda.toLowerCase();
      const coincideTexto =
        d.municipio.toLowerCase().includes(q) ||
        d.dominio.toLowerCase().includes(q) ||
        (d.dominio_real || '').toLowerCase().includes(q);
      const coincideTramo = tramo === 'todos' || obtenerTramoPoblacion(meta.poblacion) === tramo;
      const coincideComarca = comarca === 'Todas' || meta.comarca === comarca;
      return coincideTexto && coincideTramo && coincideComarca;
    });

    const copia = [...base];
    if (orden === 'alfabetico') {
      copia.sort((a, b) => a.municipio.localeCompare(b.municipio, 'es'));
    } else if (orden === 'indice_desc') {
      copia.sort((a, b) => (b.score || 0) - (a.score || 0) || a.municipio.localeCompare(b.municipio, 'es'));
    } else if (orden === 'apoyo_primero') {
      copia.sort((a, b) => (a.score || 0) - (b.score || 0) || a.municipio.localeCompare(b.municipio, 'es'));
    } else if (orden === 'poblacion_desc') {
      copia.sort((a, b) => (obtenerMetaConcejo(b.dominio).poblacion || 0) - (obtenerMetaConcejo(a.dominio).poblacion || 0));
    }
    return copia;
  }, [datos, busqueda, tramo, comarca, orden]);

  const notaMediaFiltrada = useMemo(() => {
    if (!filtrados.length) return 0;
    const suma = filtrados.reduce((acc, d) => acc + (d.score || 0), 0);
    return Math.round(suma / filtrados.length);
  }, [filtrados]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-5 md:p-10 font-sans antialiased">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-400">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Observatorio de Salud Digital · 78 Concejos de Asturias</h1>
              <p className="text-sm text-slate-400">Seguimiento técnico público (OSINT pasivo) de portales y Sedes Electrónicas municipales</p>
            </div>
          </div>
          {seleccionado && (
            <button
              onClick={() => setSeleccionado(null)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Volver al Observatorio
            </button>
          )}
        </header>

        {!seleccionado ? (
          <div className="space-y-6">
            <PanelEjecutivo datos={datos} />
            <MapaAsturias geojson={geojson} datos={datos} onSeleccionar={setSeleccionado} />

            {/* PESTAÑAS PRINCIPALES */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap bg-slate-900 border border-slate-800 rounded-xl p-1 gap-1">
                <button
                  onClick={() => setPestana('directorio')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer ${
                    pestana === 'directorio' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <List className="w-4 h-4" /> Directorio ({datos.length})
                </button>
                <button
                  onClick={() => setPestana('muro')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer ${
                    pestana === 'muro' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <History className="w-4 h-4" /> Muro ({historico.eventos?.length || 0})
                </button>
                <button
                  onClick={() => setPestana('proveedores')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer ${
                    pestana === 'proveedores' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Server className="w-4 h-4" /> Proveedores
                </button>
                <button
                  onClick={() => setPestana('comparador')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer ${
                    pestana === 'comparador' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Scale className="w-4 h-4" /> Comparador
                </button>
                <button
                  onClick={() => setPestana('metodologia')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer ${
                    pestana === 'metodologia' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <BookOpen className="w-4 h-4" /> Metodología
                </button>
              </div>
            </div>

            {pestana === 'directorio' && (
              <div className="space-y-4">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5 flex-1">
                    <div className="relative w-full sm:w-52">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Buscar concejo..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 focus:outline-none text-sm"
                      />
                    </div>

                    <select
                      value={tramo}
                      onChange={(e) => setTramo(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 focus:border-emerald-500 focus:outline-none"
                    >
                      {TRAMOS_POBLACION.map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>

                    <select
                      value={comarca}
                      onChange={(e) => setComarca(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 focus:border-emerald-500 focus:outline-none"
                    >
                      {COMARCAS_ASTURIAS.map((c) => (
                        <option key={c} value={c}>{c === 'Todas' ? 'Todas las comarcas' : `Comarca: ${c}`}</option>
                      ))}
                    </select>

                    <select
                      value={orden}
                      onChange={(e) => setOrden(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="alfabetico">Orden: Alfabético (A–Z)</option>
                      <option value="apoyo_primero">Orden: Apoyo prioritario primero</option>
                      <option value="indice_desc">Orden: Índice de madurez (mayor a menor)</option>
                      <option value="poblacion_desc">Orden: Población (INE)</option>
                    </select>
                  </div>

                  <div className="text-xs text-slate-400 flex items-center gap-3">
                    <span>Mostrando <strong className="text-white">{filtrados.length}</strong></span>
                    <span>·</span>
                    <span>
                      Índice medio: <strong className={colorNota(notaMediaFiltrada)}>{notaMediaFiltrada}/100</strong>
                    </span>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="p-4">Concejo</th>
                        <th className="p-4">Madurez</th>
                        <th className="p-4 hidden md:table-cell">Correo</th>
                        <th className="p-4 hidden md:table-cell">Privacidad</th>
                        <th className="p-4 hidden md:table-cell">Sede Elec.</th>
                        <th className="p-4 hidden lg:table-cell">Accesibilidad</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filtrados.map((ayto) => {
                        const meta = obtenerMetaConcejo(ayto.dominio);
                        const niv = nivelMadurez(ayto.score);
                        return (
                          <tr
                            key={ayto.dominio}
                            onClick={() => setSeleccionado(ayto)}
                            className="hover:bg-slate-800/50 cursor-pointer transition"
                          >
                            <td className="p-4">
                              <div className="font-semibold text-white">{ayto.municipio}</div>
                              <div className="text-xs text-slate-400">
                                {ayto.dominio_real || ayto.dominio} · {meta.comarca} ({formatearPoblacion(meta.poblacion)})
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${niv.clase}`}>
                                  {niv.texto}
                                </span>
                                <span className={`font-bold text-sm ${colorNota(ayto.score)}`}>{ayto.score}/100</span>
                                <BadgeDelta delta={ayto.delta} />
                              </div>
                            </td>
                            {[ayto.dns.estado, ayto.web.estado_privacidad, ayto.sede?.estado || 'mejorable'].map((est, i) => {
                              const b = badgeEstado(est);
                              return (
                                <td key={i} className="p-4 hidden md:table-cell">
                                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${b.clase}`}>{b.texto}</span>
                                </td>
                              );
                            })}
                            <td className="p-4 hidden lg:table-cell font-medium text-slate-300">
                              {ayto.pagespeed?.accesibilidad != null ? `${ayto.pagespeed.accesibilidad}/100` : 'Sin datos'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {pestana === 'muro' && (
              <div className="space-y-3">
                {historico.eventos?.length > 0 ? (
                  historico.eventos.map((ev, idx) => {
                    const aytoRel = porDominio[ev.dominio];
                    return (
                      <div
                        key={idx}
                        onClick={() => aytoRel && setSeleccionado(aytoRel)}
                        className={`bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-2.5 transition ${
                          aytoRel ? 'hover:bg-slate-800/60 cursor-pointer' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-xs font-medium text-slate-400 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-lg">
                              {ev.fecha}
                            </span>
                            <span className="font-semibold text-white">{ev.municipio}</span>
                            <span className="text-xs text-slate-500">{aytoRel?.dominio_real || ev.dominio}</span>
                          </div>
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-slate-400">{ev.score_anterior} →</span>
                            <span className={`font-bold ${colorNota(ev.score_nuevo)}`}>{ev.score_nuevo}/100</span>
                            <BadgeDelta delta={ev.delta} />
                          </div>
                        </div>
                        <ul className="space-y-1 text-sm text-slate-300 pl-1">
                          {ev.cambios?.map((c, i) => (
                            <li key={i}>• {c}</li>
                          ))}
                        </ul>
                      </div>
                    );
                  })
                ) : (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-2">
                    <Minus className="w-6 h-6 text-slate-500 mx-auto" />
                    <p className="font-medium text-slate-200">Aún no hay cambios registrados entre capturas</p>
                    <p className="text-sm text-slate-400 max-w-xl mx-auto">
                      Cada domingo el observatorio compara la nueva captura con la semana anterior. En cuanto un concejo active una cabecera, elimine un rastreador o mejore su índice, aparecerá aquí automáticamente.
                    </p>
                  </div>
                )}
              </div>
            )}

            {pestana === 'proveedores' && (
              <Proveedores datos={datos} onSeleccionar={setSeleccionado} />
            )}

            {pestana === 'comparador' && (
              <Comparador datos={datos} onSeleccionar={setSeleccionado} />
            )}

            {pestana === 'metodologia' && (
              <Metodologia datos={datos} onSeleccionar={setSeleccionado} />
            )}
          </div>
        ) : (
          <DetalleForense
            ayto={seleccionado}
            registroHistorico={historico.concejos?.[seleccionado.dominio]}
          />
        )}

        <footer className="border-t border-slate-800 pt-6 pb-4 text-xs text-slate-400 flex flex-col sm:flex-row justify-between gap-3">
          <p>
            Observatorio automatizado basado exclusivamente en información pública (OSINT pasivo), sin intrusión ni pruebas agresivas. Esta web no utiliza cookies ni rastreadores de terceros.
          </p>
          <p className="shrink-0">
            ¿Representas a un concejo y deseas revisar un dato?{' '}
            <a href="mailto:redireccion-gmail.outer058@passinbox.com" className="text-emerald-400 hover:underline">
              Protocolo de rectificación
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
}
