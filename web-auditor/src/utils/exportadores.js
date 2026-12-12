import { jsPDF } from 'jspdf';
import { obtenerMetaConcejo } from '../data/concejosMeta';

const escaparCSV = (val) => {
  const txt = val == null ? '' : String(val).replace(/"/g, '""');
  return `"${txt}"`;
};

export function calcularMetricasRegionales(datos) {
  const total = datos.length || 1;
  const mediaGlobal = Math.round(datos.reduce((a, d) => a + (d.score || 0), 0) / total);
  const correoOk = datos.filter((d) => d.dns?.estado === 'ok').length;
  const sinTrackers = datos.filter((d) => (d.web?.trackers || []).length === 0 && d.web?.accesible !== false).length;
  const sedeOk = datos.filter((d) => d.sede?.estado === 'ok').length;
  const sinHsts = datos.filter((d) => !d.web?.cabeceras?.hsts && d.web?.accesible !== false).length;
  const conFugaVersion = datos.filter((d) => (d.web?.tecnologia?.fugas_version || []).length > 0).length;
  const conTrackers = datos.filter((d) => (d.web?.trackers || []).length > 0).length;
  const sinDmarcActivo = datos.filter((d) => d.dns?.estado !== 'ok').length;

  const urbanos = datos.filter((d) => (obtenerMetaConcejo(d.dominio).poblacion || 0) >= 10000);
  const rurales = datos.filter((d) => (obtenerMetaConcejo(d.dominio).poblacion || 0) < 10000);
  const mediaUrbano = urbanos.length ? Math.round(urbanos.reduce((a, d) => a + d.score, 0) / urbanos.length) : 0;
  const mediaRural = rurales.length ? Math.round(rurales.reduce((a, d) => a + d.score, 0) / rurales.length) : 0;

  const porComarcaMap = {};
  datos.forEach((d) => {
    const c = obtenerMetaConcejo(d.dominio).comarca;
    if (!porComarcaMap[c]) porComarcaMap[c] = { comarca: c, suma: 0, total: 0 };
    porComarcaMap[c].suma += d.score || 0;
    porComarcaMap[c].total += 1;
  });
  const porComarca = Object.values(porComarcaMap)
    .map((c) => ({ ...c, media: Math.round(c.suma / c.total) }))
    .sort((a, b) => b.media - a.media);

  const quickWins = [
    {
      titulo: 'Activar cabecera HSTS en el servidor web',
      concejosAfectados: sinHsts,
      gananciaMedia: Math.round((sinHsts * 4) / total * 10) / 10,
      esfuerzo: 'Bajo (1 línea en Nginx/Apache)',
    },
    {
      titulo: 'Bloquear rastreadores previos al consentimiento (AEPD)',
      concejosAfectados: conTrackers,
      gananciaMedia: Math.round((conTrackers * 20) / total * 10) / 10,
      esfuerzo: 'Bajo-medio (gestor de cookies)',
    },
    {
      titulo: 'Activar política DMARC (quarantine/reject) + SPF',
      concejosAfectados: sinDmarcActivo,
      gananciaMedia: Math.round((sinDmarcActivo * 10) / total * 10) / 10,
      esfuerzo: 'Bajo (registro DNS TXT)',
    },
  ].sort((a, b) => b.gananciaMedia - a.gananciaMedia);

  return {
    total: datos.length,
    mediaGlobal,
    pctCorreoOk: Math.round((correoOk / total) * 100),
    pctSinTrackers: Math.round((sinTrackers / total) * 100),
    pctSedeOk: Math.round((sedeOk / total) * 100),
    correoOk,
    sinTrackers,
    sedeOk,
    mediaUrbano,
    mediaRural,
    brechaUrbanoRural: mediaUrbano - mediaRural,
    nUrbanos: urbanos.length,
    nRurales: rurales.length,
    conFugaVersion,
    porComarca,
    quickWins,
  };
}

export function exportarCSV(datos) {
  const encabezados = [
    'Concejo', 'Comarca', 'Poblacion_INE', 'Dominio_Real', 'Indice_Madurez',
    'Nivel_Madurez', 'Estado_Correo', 'SPF_Politica', 'DMARC_Politica', 'DNSSEC', 'IPv6', 'CAA',
    'Estado_Privacidad', 'Trackers_Previos', 'Boton_Rechazar', 'Respeta_Rechazo',
    'Cabeceras_Activas_4', 'HSTS', 'CSP', 'Anti_Clickjacking', 'NoSniff',
    'Estado_Sede', 'Plataforma_Sede', 'Accesibilidad_Lighthouse', 'Declaracion_Acc_OK',
    'Portal_Transparencia', 'Canal_Etico', 'SSL_Valido', 'TLS_Obsoletos',
    'CMS', 'Servidor', 'Proveedor_DNS', 'Subdominios_crtsh', 'Security_txt', 'Fecha_Captura'
  ];

  const filas = [...datos]
    .sort((a, b) => a.municipio.localeCompare(b.municipio, 'es'))
    .map((d) => {
      const meta = obtenerMetaConcejo(d.dominio);
      const cab = d.web?.cabeceras || {};
      const nCab = Object.values(cab).filter(Boolean).length;
      const nivel = d.score >= 75 ? 'Consolidado' : d.score >= 45 ? 'En progreso' : 'Apoyo prioritario';
      const pc = d.web?.prueba_cookies || {};
      return [
        d.municipio,
        meta.comarca,
        meta.poblacion ?? '',
        d.dominio_real || d.dominio,
        d.score,
        nivel,
        d.dns?.estado || '',
        d.dns?.politica_spf || (d.dns?.spf ? 'presente' : 'ausente'),
        d.dns?.politica_dmarc || 'ninguna',
        d.dns?.dnssec ? 'Si' : 'No',
        d.dns?.ipv6 ? 'Si' : 'No',
        (d.dns?.caa || []).length > 0 ? 'Si' : 'No',
        d.web?.estado_privacidad || '',
        (d.web?.trackers || []).length,
        pc.tiene_boton_rechazar ? 'Si' : 'No',
        pc.respeta_rechazo === true ? 'Si' : pc.respeta_rechazo === false ? 'No' : 'N/A',
        nCab,
        cab.hsts ? 'Si' : 'No',
        cab.csp ? 'Si' : 'No',
        cab.x_frame ? 'Si' : 'No',
        cab.x_content_type ? 'Si' : 'No',
        d.sede?.estado || 'mejorable',
        d.sede?.plataforma || 'No localizada',
        d.pagespeed?.accesibilidad ?? '',
        d.accesibilidad_legal?.http_ok ? 'Si' : 'No',
        d.obligaciones_legales?.transparencia?.http_ok ? 'Si' : 'No localizado',
        d.obligaciones_legales?.canal_etico?.http_ok ? 'Si' : 'No localizado',
        d.ssl?.valido ? 'Si' : 'No',
        (d.ssl?.tls_obsoletos || []).join(' / ') || 'Ninguno',
        d.web?.tecnologia?.cms || '',
        d.web?.tecnologia?.servidor_tipo || '',
        d.proveedores?.proveedor_dns || '',
        d.subdominios_pasivos?.total ?? '',
        d.security_txt?.presente ? 'Si' : 'No',
        d.fecha || '',
      ].map(escaparCSV).join(';');
    });

  const contenido = '\uFEFF' + [encabezados.join(';'), ...filas].join('\r\n');
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Observatorio_Salud_Digital_Asturias_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function descargarDossierAsturiasPDF(datos) {
  const m = calcularMetricasRegionales(datos);
  const doc = new jsPDF();
  let y = 18;

  const linea = (txt, tam = 9.5, negrita = false, x = 15, extra = 2.2) => {
    doc.setFont(undefined, negrita ? 'bold' : 'normal');
    doc.setFontSize(tam);
    const partes = doc.splitTextToSize(txt, 195 - x);
    if (y + partes.length * (tam * 0.45) > 280) {
      doc.addPage();
      y = 18;
    }
    doc.text(partes, x, y);
    y += partes.length * (tam * 0.45) + extra;
  };

  linea('OBSERVATORIO REGIONAL DE SALUD DIGITAL DE ASTURIAS', 14, true, 15, 2.5);
  linea('Informe Ejecutivo Autonómico de Portales y Sedes Electrónicas Municipales (OSINT)', 10, false, 15, 2);
  linea(`Fecha de emisión: ${new Date().toLocaleDateString('es-ES')} · Muestra analizada: ${m.total} concejos`, 9, false, 15, 4);
  doc.line(15, y - 2, 195, y - 2);
  y += 3;

  linea('1. INDICADORES GLOBALES DEL PRINCIPADO', 11, true, 15, 2.5);
  linea(`• Índice medio de madurez técnica de Asturias: ${m.mediaGlobal}/100`, 9.5, false, 18, 1.5);
  linea(`• Correo institucional protegido (SPF + DMARC activo): ${m.pctCorreoOk}% (${m.correoOk}/${m.total} concejos)`, 9.5, false, 18, 1.5);
  linea(`• Portales sin rastreadores previos al consentimiento: ${m.pctSinTrackers}% (${m.sinTrackers}/${m.total} concejos)`, 9.5, false, 18, 1.5);
  linea(`• Sedes Electrónicas en estado óptimo: ${m.pctSedeOk}% (${m.sedeOk}/${m.total} concejos)`, 9.5, false, 18, 1.5);
  linea(`• Brecha territorial (Urbano ≥ 10.000 hab. vs Rural < 10.000 hab.): ${m.mediaUrbano}/100 frente a ${m.mediaRural}/100 (diferencia: ${m.brechaUrbanoRural > 0 ? '+' : ''}${m.brechaUrbanoRural} puntos)`, 9.5, true, 18, 4);

  linea('2. POR DÓNDE EMPEZAR EN ASTURIAS (MEJORAS DE ALTO IMPACTO / BAJO ESFUERZO)', 11, true, 15, 2.5);
  m.quickWins.forEach((q, idx) => {
    linea(`${idx + 1}. ${q.titulo}`, 9.5, true, 18, 1);
    linea(`Afecta a ${q.concejosAfectados} concejos · Esfuerzo: ${q.esfuerzo} · Subiría la media regional hasta +${q.gananciaMedia} puntos.`, 9, false, 22, 2.5);
  });
  y += 2;

  linea('3. MEDIA DE MADUREZ POR COMARCA', 11, true, 15, 2.5);
  m.porComarca.forEach((c) => {
    linea(`• Comarca de ${c.comarca} (${c.total} concejos): ${c.media}/100`, 9.5, false, 18, 1.5);
  });
  y += 3;

  const sedesMap = {};
  datos.forEach((d) => {
    const p = d.sede?.plataforma || 'Sin sede localizada';
    if (!sedesMap[p]) sedesMap[p] = { nombre: p, n: 0, suma: 0 };
    sedesMap[p].n += 1;
    sedesMap[p].suma += d.score || 0;
  });
  linea('4. CONCENTRACIÓN POR PLATAFORMA DE SEDE ELECTRÓNICA (EFECTO DOMINÓ)', 11, true, 15, 2.5);
  Object.values(sedesMap)
    .sort((a, b) => b.n - a.n)
    .forEach((p) => {
      linea(`• ${p.nombre}: ${p.n} concejos (índice medio: ${Math.round(p.suma / p.n)}/100)`, 9.5, false, 18, 1.5);
    });
  y += 3;

  linea('5. NOTA METODOLÓGICA Y ENFOQUE DE ASISTENCIA', 11, true, 15, 2.5);
  linea(
    'Este observatorio emplea exclusivamente comprobaciones públicas y no intrusivas (OSINT pasivo). Sus resultados constituyen una fotografía técnica orientada a facilitar la cooperación interadministrativa, la asistencia técnica a concejos rurales y el cumplimiento del Esquema Nacional de Seguridad (RD 311/2022), RGPD/LSSI y RD 1112/2018.',
    9,
    false,
    18,
    2
  );

  doc.save(`Dossier_Ejecutivo_Asturias_${new Date().toISOString().slice(0, 10)}.pdf`);
}
