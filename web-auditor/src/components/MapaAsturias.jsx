import { useMemo, useRef, useState } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { colorNota, fillMapa, normalizarNombre } from '../utils/auditoria';
import { obtenerMetaConcejo, formatearPoblacion } from '../data/concejosMeta';

function BadgeDeltaMini({ delta }) {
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

export default function MapaAsturias({ geojson, datos, onSeleccionar }) {
  const contenedorRef = useRef(null);
  const [hoverInfo, setHoverInfo] = useState(null);
  const [tocado, setTocado] = useState(null);

  const porDominio = useMemo(() => {
    const m = {};
    datos.forEach((d) => { m[d.dominio] = d; });
    return m;
  }, [datos]);

  const porNombre = useMemo(() => {
    const m = {};
    datos.forEach((d) => { m[normalizarNombre(d.municipio)] = d; });
  if (m.coana) m.cuana = m.coana;

    return m;
  }, [datos]);

  const resumen = useMemo(() => {
    let ok = 0, mej = 0, crit = 0;
    datos.forEach((d) => {
      if (d.score >= 75) ok++;
      else if (d.score >= 45) mej++;
      else crit++;
    });
    return { ok, mej, crit };
  }, [datos]);

  const svgData = useMemo(() => {
    if (!geojson?.features?.length) return null;
    let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;

    const recorrer = (coords) => {
      if (typeof coords[0] === 'number') {
        if (coords[0] < minLon) minLon = coords[0];
        if (coords[0] > maxLon) maxLon = coords[0];
        if (coords[1] < minLat) minLat = coords[1];
        if (coords[1] > maxLat) maxLat = coords[1];
      } else {
        coords.forEach(recorrer);
      }
    };
    geojson.features.forEach((f) => f.geometry?.coordinates && recorrer(f.geometry.coordinates));

    const cosLat = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
    const anchoGeo = (maxLon - minLon) * cosLat;
    const altoGeo = maxLat - minLat;
    const W = 900, H = 410, PAD = 18;
    const escala = Math.min((W - PAD * 2) / anchoGeo, (H - PAD * 2) / altoGeo);
    const offX = (W - anchoGeo * escala) / 2;
    const offY = (H - altoGeo * escala) / 2;

    const proy = ([lon, lat]) => [
      (offX + (lon - minLon) * cosLat * escala).toFixed(1),
      (offY + (maxLat - lat) * escala).toFixed(1),
    ];

    const anilloAD = (ring) =>
      ring.map((pt, i) => `${i === 0 ? 'M' : 'L'}${proy(pt).join(',')}`).join(' ') + ' Z';

    const items = geojson.features.map((f, idx) => {
      const { type, coordinates } = f.geometry || {};
      let d = '';
      if (type === 'Polygon') d = coordinates.map(anilloAD).join(' ');
      else if (type === 'MultiPolygon') d = coordinates.map((poly) => poly.map(anilloAD).join(' ')).join(' ');

      const props = f.properties || {};
      const ayto =
        (props.dominio && porDominio[props.dominio]) ||
        porNombre[normalizarNombre(props.municipio)] ||
        null;

      return {
        key: props.dominio || `${props.municipio}-${idx}`,
        nombre: ayto?.municipio || props.municipio || 'Concejo',
        meta: ayto ? obtenerMetaConcejo(ayto.dominio) : null,
        ayto,
        d,
      };
    });

    return { W, H, items };
  }, [geojson, porDominio, porNombre]);

  const manejarMovimiento = (e, item) => {
    const rect = contenedorRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHoverInfo({
      item,
      x: Math.min(Math.max(e.clientX - rect.left, 95), rect.width - 95),
      y: Math.max(e.clientY - rect.top - 14, 56),
    });
  };

  const manejarClic = (item) => {
    if (!item.ayto) return;
    const tieneRaton = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    if (tieneRaton || tocado?.key === item.key) {
      onSeleccionar(item.ayto);
    } else {
      setTocado(item);
    }
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 md:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Mapa de Salud Digital de Asturias</h2>
          <p className="text-xs text-slate-400">
            Pasa por encima para ver la nota o pulsa en un concejo para abrir su auditoría
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Consolidado ≥ 75 ({resumen.ok})
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> En progreso 45–74 ({resumen.mej})
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Apoyo prioritario {'<'} 45 ({resumen.crit})
          </span>
        </div>
      </div>

      {svgData ? (
        <div ref={contenedorRef} className="relative w-full select-none">
          <svg
            viewBox={`0 0 ${svgData.W} ${svgData.H}`}
            className="w-full h-auto max-h-[430px] block"
            onMouseLeave={() => setHoverInfo(null)}
          >
            {svgData.items.map((item) => {
              const activo = hoverInfo?.item.key === item.key || tocado?.key === item.key;
              return (
                <path
                  key={item.key}
                  d={item.d}
                  fill={fillMapa(item.ayto?.score, activo)}
                  fillOpacity={activo ? 1 : 0.82}
                  stroke={activo ? '#ffffff' : '#020617'}
                  strokeWidth={activo ? 2 : 0.9}
                  className="transition-colors duration-150 cursor-pointer"
                  onMouseMove={(e) => manejarMovimiento(e, item)}
                  onClick={() => manejarClic(item)}
                />
              );
            })}
          </svg>

          {hoverInfo && (
            <div
              style={{ left: hoverInfo.x, top: hoverInfo.y }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-20 bg-slate-950/95 border border-slate-700 rounded-xl px-3.5 py-2 shadow-xl backdrop-blur-sm min-w-[175px]"
            >
              <div className="font-semibold text-sm text-white">{hoverInfo.item.nombre}</div>
              {hoverInfo.item.meta && (
                <div className="text-[11px] text-slate-400">
                  {hoverInfo.item.meta.comarca} · {formatearPoblacion(hoverInfo.item.meta.poblacion)}
                </div>
              )}
              {hoverInfo.item.ayto ? (
                <div className="flex items-center gap-2 mt-1">
                  <span className={`font-bold text-sm ${colorNota(hoverInfo.item.ayto.score)}`}>
                    {hoverInfo.item.ayto.score}/100
                  </span>
                  <BadgeDeltaMini delta={hoverInfo.item.ayto.delta} />
                </div>
              ) : (
                <div className="text-xs text-slate-400 mt-0.5">Sin datos</div>
              )}
            </div>
          )}

          {tocado?.ayto && (
            <div className="mt-3 flex items-center justify-between gap-3 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 sm:hidden">
              <div>
                <div className="font-semibold text-sm text-white">{tocado.ayto.municipio}</div>
                <div className="flex items-center gap-2 text-xs">
                  <span className={`font-bold ${colorNota(tocado.ayto.score)}`}>{tocado.ayto.score}/100</span>
                  <BadgeDeltaMini delta={tocado.ayto.delta} />
                </div>
              </div>
              <button
                onClick={() => onSeleccionar(tocado.ayto)}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white cursor-pointer"
              >
                Ver auditoría
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-6 text-center text-sm text-slate-400">
          El mapa geográfico aparecerá automáticamente en cuanto se cargue `asturias_concejos.geojson`.
        </div>
      )}
    </section>
  );
}
