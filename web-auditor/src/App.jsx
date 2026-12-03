import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Shield, Mail, Cookie, Lock, ArrowLeft, Search, ExternalLink,
  FileDown, Building2, Gauge, ShieldAlert, ChevronDown, ChevronUp
} from 'lucide-react';

const colorNota = (score) => {
  if (score >= 75) return 'text-emerald-400';
  if (score >= 45) return 'text-amber-400';
  return 'text-rose-400';
};

const badgeEstado = (estado) => {
  if (estado === 'ok') return { texto: 'Óptimo', clase: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' };
  if (estado === 'mejorable') return { texto: 'Mejorable', clase: 'bg-amber-500/15 text-amber-400 border-amber-500/30' };
  if (estado === 'sin_datos') return { texto: 'Sin datos', clase: 'bg-slate-500/15 text-slate-300 border-slate-500/30' };
  return { texto: 'Crítico', clase: 'bg-rose-500/15 text-rose-400 border-rose-500/30' };
};

const estiloSeveridad = {
  alta: { label: 'Alta', clase: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
  media: { label: 'Media', clase: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  baja: { label: 'Baja', clase: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  ok: { label: 'Correcto', clase: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
};

function generarHallazgos(ayto) {
  const dom = ayto.dominio;
  const fecha = ayto.fecha;
  const web = ayto.web || {};
  const dns = ayto.dns || {};
  const ssl = ayto.ssl || {};
  const sede = ayto.sede || {};
  const ps = ayto.pagespeed || {};
  const cab = web.cabeceras || {};
  const cabRaw = web.cabeceras_raw || {};
  const setCookies = web.set_cookies_raw || [];

  const lista = [];

  // ================= 1. CORREO (DNS / SPF / DMARC) =================
  if (!dns.spf) {
    lista.push({
      id: 'spf_ausente',
      panel: 'correo',
      severidad: 'alta',
      titulo: 'El dominio no publica registro SPF',
      subtituloNorma: 'Esquema Nacional de Seguridad (ENS) · buena práctica antiphishing',
      queEs: `El dominio ${dom} no indica en su DNS qué servidores tienen permiso para enviar correos electrónicos en su nombre.`,
      porQueImporta: 'Sin SPF, los servidores de correo de los ciudadanos (Gmail, Outlook) no pueden distinguir si un email enviado desde ese dominio sale del ayuntamiento o de un estafador.',
      laNorma: 'Recomendación del CCN-CERT y del Esquema Nacional de Seguridad (RD 311/2022) para la protección del correo electrónico institucional (RFC 7208).',
      pruebaTitulo: `No se encontró ningún registro TXT con "v=spf1" en ${dom}`,
      pruebaContexto: `Consulta DNS tipo TXT sobre ${dom}, realizada el ${fecha}.`,
      capturaLiteral: `TXT ${dom} -> (sin registro v=spf1)`,
      compruebaloTu: `Abre una terminal y ejecuta "dig +short TXT ${dom}" (en Windows: "nslookup -type=txt ${dom}"). Comprueba que no aparece ninguna línea empezando por "v=spf1".`,
      comoSeArregla: 'Publicar un registro TXT en la zona DNS con los servidores autorizados terminado en "-all" (por ejemplo: v=spf1 include:servidor.es -all).',
      asiQuedaBien: 'Los servidores receptores solo aceptarán correos salientes de las IPs o proveedores listados explícitamente.',
      dondeSeToca: `En el panel de gestión DNS del dominio ${dom}.`,
      esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo (unos minutos de configuración DNS, sin cambiar código web).',
      loQueNoDice: 'No prueba que se esté sufriendo phishing hoy ni inspecciona la existencia de firmas DKIM (que requieren conocer el selector privado).'
    });
  }

  if (!dns.dmarc || dns.politica_dmarc === 'none') {
    const esAusente = !dns.dmarc;
    lista.push({
      id: esAusente ? 'dmarc_ausente' : 'dmarc_pasivo',
      panel: 'correo',
      severidad: esAusente ? 'alta' : 'media',
      titulo: esAusente
        ? 'El dominio no tiene registro DMARC'
        : 'DMARC está en modo pasivo (p=none) y no frena correos falsos',
      subtituloNorma: 'ENS / CCN-CERT · prevención de suplantación de identidad',
      queEs: esAusente
        ? `No existe el subdominio técnico _dmarc.${dom} que indica qué hacer con los correos falsos.`
        : `El dominio publica DMARC, pero con política "p=none", lo que significa que solo observa y no ordena rechazar ni enviar a spam los correos fraudulentos.`,
      porQueImporta: 'Sin una política DMARC activa (quarantine o reject), cualquiera puede enviar una multa o notificación falsa haciéndose pasar por el ayuntamiento y llegar a la bandeja de entrada del vecino.',
      laNorma: 'Estándar IETF RFC 7489 y guías de seguridad del correo del CCN-CERT (ENS).',
      pruebaTitulo: esAusente
        ? `Sin registro TXT en _dmarc.${dom}`
        : `Política p=none detectada en _dmarc.${dom}`,
      pruebaContexto: `Consulta DNS tipo TXT sobre _dmarc.${dom}, realizada el ${fecha}.`,
      capturaLiteral: dns.dmarc ? `_dmarc.${dom} -> ${dns.dmarc}` : `TXT _dmarc.${dom} -> NXDOMAIN / vacío`,
      compruebaloTu: `Ejecuta en terminal "dig +short TXT _dmarc.${dom}" o introdúcelo en MXToolbox (DMARC Lookup).`,
      comoSeArregla: esAusente
        ? 'Crear un registro TXT en "_dmarc" con política progresiva hasta llegar a "v=DMARC1; p=quarantine;" o "p=reject;" añadiendo un correo "rua=" para recibir informes.'
        : 'Una vez revisados los informes "rua=" para confirmar que ningún envío legítimo falla, cambiar "p=none" por "p=quarantine" o "p=reject".',
      asiQuedaBien: 'Cualquier correo suplantado que falle SPF/DKIM irá directo a spam o será rechazado antes de llegar al ciudadano.',
      dondeSeToca: `En la zona DNS de ${dom}.`,
      esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo-medio (requiere validar primero qué plataformas legítimas envían correos).',
      loQueNoDice: 'No evalúa si los filtros antispam internos del ayuntamiento bloquean correos entrantes; solo mide cómo protege a terceros de correos que suplanten su dominio.'
    });
  }

  if (dns.estado === 'ok') {
    lista.push({
      id: 'correo_ok',
      panel: 'correo',
      severidad: 'ok',
      titulo: 'Correo protegido con SPF y DMARC activo',
      subtituloNorma: 'Cumple buenas prácticas RFC 7208 y RFC 7489',
      queEs: `El dominio ${dom} declara sus servidores autorizados (SPF) y aplica una política DMARC estricta (${dns.politica_dmarc}).`,
      porQueImporta: 'Reduce drásticamente la probabilidad de que un atacante suplante al ayuntamiento mediante correos fraudulentos.',
      laNorma: 'RFC 7208 (SPF), RFC
