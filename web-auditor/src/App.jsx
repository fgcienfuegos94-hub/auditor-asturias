import { useEffect, useMemo, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Shield, Mail, Cookie, Lock, ArrowLeft, Search, ExternalLink,
  FileDown, Building2, Gauge, ShieldAlert, ChevronDown, ChevronUp,
  Trophy, History, TrendingUp, TrendingDown, Minus
} from 'lucide-react';

const colorNota = (score) => {
  if (score >= 75) return 'text-emerald-400';
  if (score >= 45) return 'text-amber-400';
  return 'text-rose-400';
};

const fillMapa = (score, activo) => {
  if (score == null) return activo ? '#475569' : '#1e293b';
  if (score >= 75) return activo ? '#34d399' : '#10b981';
  if (score >= 45) return activo ? '#fbbf24' : '#f59e0b';
  return activo ? '#fb7185' : '#f43f5e';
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

const normalizarNombre = (txt = '') =>
  txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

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

function generarHallazgos(ayto) {
  const dom = ayto.dominio;
  const domReal = ayto.dominio_real || dom;
  const fecha = ayto.fecha;
  const web = ayto.web || {};
  const dns = ayto.dns || {};
  const domDns = dns.dominio_auditado || domReal;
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
      dominioMostrado: domDns,
      severidad: 'alta',
      titulo: 'El dominio no publica registro SPF',
      subtituloNorma: 'Esquema Nacional de Seguridad (ENS) · buena práctica antiphishing',
      queEs: `El dominio ${domDns} no indica en su DNS qué servidores tienen permiso para enviar correos electrónicos en su nombre.`,
      porQueImporta: 'Sin SPF, los servidores de correo de los ciudadanos (Gmail, Outlook) no pueden distinguir si un email enviado desde ese dominio sale del ayuntamiento o de un estafador.',
      laNorma: 'Recomendación del CCN-CERT y del Esquema Nacional de Seguridad (RD 311/2022) para la protección del correo electrónico institucional (RFC 7208).',
      pruebaTitulo: `No se encontró ningún registro TXT con "v=spf1" en ${domDns}`,
      pruebaContexto: `Consulta DNS tipo TXT sobre ${domDns}, realizada el ${fecha}.`,
      capturaLiteral: `TXT ${domDns} -> (sin registro v=spf1)`,
      compruebaloTu: `Abre una terminal y ejecuta "dig +short TXT ${domDns}" (en Windows: "nslookup -type=txt ${domDns}"). Comprueba que no aparece ninguna línea empezando por "v=spf1".`,
      comoSeArregla: 'Publicar un registro TXT en la zona DNS con los servidores autorizados terminado en "-all" (por ejemplo: v=spf1 include:servidor.es -all).',
      asiQuedaBien: 'Los servidores receptores solo aceptarán correos salientes de las IPs o proveedores listados explícitamente.',
      dondeSeToca: `En el panel de gestión DNS del dominio ${domDns}.`,
      esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo (unos minutos de configuración DNS, sin cambiar código web).',
      loQueNoDice: 'No prueba que se esté sufriendo phishing hoy ni inspecciona la existencia de firmas DKIM (que requieren conocer el selector privado).'
    });
  }

  if (!dns.dmarc || dns.politica_dmarc === 'none') {
    const esAusente = !dns.dmarc;
    lista.push({
      id: esAusente ? 'dmarc_ausente' : 'dmarc_pasivo',
      panel: 'correo',
      dominioMostrado: domDns,
      severidad: esAusente ? 'alta' : 'media',
      titulo: esAusente
        ? 'El dominio no tiene registro DMARC'
        : 'DMARC está en modo pasivo (p=none) y no frena correos falsos',
      subtituloNorma: 'ENS / CCN-CERT · prevención de suplantación de identidad',
      queEs: esAusente
        ? `No existe el subdominio técnico _dmarc.${domDns} que indica qué hacer con los correos falsos.`
        : `El dominio publica DMARC, pero con política "p=none", lo que significa que solo observa y no ordena rechazar ni enviar a spam los correos fraudulentos.`,
      porQueImporta: 'Sin una política DMARC activa (quarantine o reject), cualquiera puede enviar una multa o notificación falsa haciéndose pasar por el ayuntamiento y llegar a la bandeja de entrada del vecino.',
      laNorma: 'Estándar IETF RFC 7489 y guías de seguridad del correo del CCN-CERT (ENS).',
      pruebaTitulo: esAusente
        ? `Sin registro TXT en _dmarc.${domDns}`
        : `Política p=none detectada en _dmarc.${domDns}`,
      pruebaContexto: `Consulta DNS tipo TXT sobre _dmarc.${domDns}, realizada el ${fecha}.`,
      capturaLiteral: dns.dmarc ? `_dmarc.${domDns} -> ${dns.dmarc}` : `TXT _dmarc.${domDns} -> NXDOMAIN / vacío`,
      compruebaloTu: `Ejecuta en terminal "dig +short TXT _dmarc.${domDns}" o introdúcelo en MXToolbox (DMARC Lookup).`,
      comoSeArregla: esAusente
        ? 'Crear un registro TXT en "_dmarc" con política progresiva hasta llegar a "v=DMARC1; p=quarantine;" o "p=reject;" añadiendo un correo "rua=" para recibir informes.'
        : 'Una vez revisados los informes "rua=" para confirmar que ningún envío legítimo falla, cambiar "p=none" por "p=quarantine" o "p=reject".',
      asiQuedaBien: 'Cualquier correo suplantado que falle SPF/DKIM irá directo a spam o será rechazado antes de llegar al ciudadano.',
      dondeSeToca: `En la zona DNS de ${domDns}.`,
      esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo-medio (requiere validar primero qué plataformas legítimas envían correos).',
      loQueNoDice: 'No evalúa si los filtros antispam internos del ayuntamiento bloquean correos entrantes; solo mide cómo protege a terceros de correos que suplanten su dominio.'
    });
  }

  if (dns.estado === 'ok') {
    lista.push({
      id: 'correo_ok',
      panel: 'correo',
      dominioMostrado: domDns,
      severidad: 'ok',
      titulo: 'Correo protegido con SPF y DMARC activo',
      subtituloNorma: 'Cumple buenas prácticas RFC 7208 y RFC 7489',
      queEs: `El dominio ${domDns} declara sus servidores autorizados (SPF) y aplica una política DMARC estricta (${dns.politica_dmarc}).`,
      porQueImporta: 'Reduce drásticamente la probabilidad de que un atacante suplante al ayuntamiento mediante correos fraudulentos.',
      laNorma: 'RFC 7208 (SPF), RFC 7489 (DMARC) y recomendaciones del CCN-CERT.',
      pruebaTitulo: `SPF y DMARC (${dns.politica_dmarc}) activos en ${domDns}`,
      pruebaContexto: `Lectura DNS del ${fecha}.`,
      capturaLiteral: `SPF:   ${dns.spf}\nDMARC: ${dns.dmarc}`,
      compruebaloTu: `Ejecuta "dig +short TXT ${domDns}" y "dig +short TXT _dmarc.${domDns}".`,
      comoSeArregla: 'No requiere cambios urgentes; mantener revisados los informes periódicos (rua) al dar de alta nuevos proveedores de correo.',
      asiQuedaBien: 'Ya cumple con la configuración defensiva recomendada.',
      dondeSeToca: `Zona DNS de ${domDns}.`,
      esfuerzoPrioridad: 'Sin acción requerida.',
      loQueNoDice: 'No comprueba la longitud ni rotación de las claves DKIM internas ni la protección de otros subdominios no escaneados.'
    });
  }

  // ================= 2. PRIVACIDAD, TRACKERS Y COOKIES (PORTADA) =================
  if ((web.trackers || []).length > 0) {
    const empresas = [...new Set(web.trackers.map((t) => t.empresa))].join(', ');
    lista.push({
      id: 'trackers_previos',
      panel: 'privacidad',
      dominioMostrado: domReal,
      severidad: 'alta',
      titulo: `Se cargan ${web.trackers.length} rastreador(es) de terceros sin aceptar cookies`,
      subtituloNorma: 'LSSI art. 22.2 y RGPD · exige consentimiento previo',
      queEs: `Al abrir la portada sin pulsar "Aceptar" en ningún banner, la web envía automáticamente peticiones a servidores de terceros (${empresas}).`,
      porQueImporta: 'Comunica la dirección IP y la visita del ciudadano a empresas privadas de publicidad o analítica sin haber pedido permiso antes.',
      laNorma: 'Artículo 22.2 de la Ley 34/2002 (LSSI-CE), RGPD y Guía sobre el uso de las cookies de la AEPD.',
      pruebaTitulo: `${web.trackers.length} peticiones a dominios de rastreo antes del consentimiento`,
      pruebaContexto: `Navegador real (Chromium/Playwright) sin interacción sobre ${web.url_final || domReal}, leído el ${fecha}.`,
      capturaLiteral: web.trackers.map((t) => `[${t.empresa}] ${t.nombre} -> ${t.url}`).join('\n'),
      compruebaloTu: `Abre ${domReal} en modo incógnito, pulsa F12, ve a la pestaña Red (Network), recarga sin tocar el aviso de cookies y filtra por "google", "facebook" o "analytics".`,
      comoSeArregla: 'Condicionar la inyección de esos scripts al gestor de consentimiento (CMP) para que no se disparen hasta que el usuario acepte, o sustituirlos por analítica alojada en servidores propios sin cookies (ej. Matomo configurado sin cookies).',
      asiQuedaBien: 'En la primera carga limpia solo se realizan peticiones al propio dominio del ayuntamiento y recursos estrictamente técnicos.',
      dondeSeToca: `En la plantilla HTML / gestor de etiquetas (Tag Manager) del portal ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad alta (riesgo legal ante la AEPD) · Esfuerzo bajo-medio.',
      loQueNoDice: 'Solo analiza la portada sin interactuar; no comprueba si el botón "Rechazar" funciona correctamente tras pulsarlo.'
    });
  }

  const sesionSinSameSite = setCookies.filter((c) => c.es_sesion && !c.tiene_samesite);
  if (sesionSinSameSite.length > 0) {
    const ejemplo = sesionSinSameSite[0];
    lista.push({
      id: 'cookie_sesion_sin_samesite',
      panel: 'privacidad',
      dominioMostrado: domReal,
      severidad: 'baja',
      titulo: 'Una cookie de sesión se pone sin el atributo SameSite',
      subtituloNorma: 'Buena práctica de seguridad (RFC 6265bis)',
      queEs: `La portada fija una cookie de sesión (${ejemplo.nombre}) sin indicar si el navegador debe enviarla cuando la petición nace desde otra web: lo deja a criterio de cada navegador.`,
      porQueImporta: 'Afecta a la seguridad frente a ataques CSRF (peticiones falsificadas entre sitios). Con el atributo SameSite explícito el navegador retiene la cookie.',
      laNorma: 'Ninguna norma legal española la exige explícitamente: es una buena práctica de seguridad según el estándar IETF de cookies (RFC 6265bis).',
      pruebaTitulo: `La cookie ${ejemplo.nombre} se sirve sin el atributo SameSite`,
      pruebaContexto: `Cabecera HTTP set-cookie recibida desde ${domReal}, leída el ${fecha}.`,
      capturaLiteral: sesionSinSameSite.map((c) => `Set-Cookie: ${c.nombre}=▒▒▒; ${c.atributos_raw}`).join('\n'),
      compruebaloTu: `Abre la portada con F12, pestaña Red (Network), pulsa en la petición principal y mira la cabecera de respuesta "set-cookie" para ${ejemplo.nombre}: verás que no aparece "SameSite=".`,
      comoSeArregla: 'Añadir "SameSite=Lax" (o "SameSite=Strict" si no hay redirecciones desde pasarelas externas) en la configuración de sesiones del servidor o la aplicación.',
      asiQuedaBien: `Set-Cookie: ${ejemplo.nombre}=▒▒▒; Path=/; Secure; HttpOnly; SameSite=Lax`,
      dondeSeToca: `En el servidor de aplicaciones (Tomcat, PHP, IIS, Liferay...) que sirve ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad baja · Esfuerzo bajo (una línea de configuración).',
      loQueNoDice: 'Que sea una cookie de sesión se deduce por su nombre técnico; los navegadores modernos suelen aplicar Lax por defecto si falta, pero los antiguos no.'
    });
  }

  const sesionSinSecureHttpOnly = setCookies.filter((c) => c.es_sesion && (!c.tiene_secure || !c.tiene_httponly));
  if (sesionSinSecureHttpOnly.length > 0) {
    const ejemplo = sesionSinSecureHttpOnly[0];
    const faltan = [!ejemplo.tiene_secure && 'Secure', !ejemplo.tiene_httponly && 'HttpOnly'].filter(Boolean).join(' y ');
    lista.push({
      id: 'cookie_sesion_sin_flags',
      panel: 'privacidad',
      dominioMostrado: domReal,
      severidad: 'media',
      titulo: `Cookie de sesión sin atributo(s) ${faltan}`,
      subtituloNorma: 'OWASP · buena práctica de seguridad de sesiones',
      queEs: `La cookie de sesión ${ejemplo.nombre} se entrega sin marcar ${faltan}.`,
      porQueImporta: 'Sin "HttpOnly" un script malicioso (XSS) podría leer la sesión con JavaScript; sin "Secure" la cookie podría viajar sin cifrar si ocurre una petición HTTP.',
      laNorma: 'Guías OWASP Session Management y RFC 6265.',
      pruebaTitulo: `Cabecera Set-Cookie de ${ejemplo.nombre} sin ${faltan}`,
      pruebaContexto: `Respuesta HTTP capturada el ${fecha}.`,
      capturaLiteral: sesionSinSecureHttpOnly.map((c) => `Set-Cookie: ${c.nombre}=▒▒▒; ${c.atributos_raw}`).join('\n'),
      compruebaloTu: `F12 -> Red (Network) -> selecciona la petición de portada -> cabeceras de respuesta "set-cookie".`,
      comoSeArregla: `Activar las banderas ${faltan} en la configuración de cookies del servidor web o framework.`,
      asiQuedaBien: `La cookie de sesión solo viaja cifrada (Secure) y es invisible para JavaScript (HttpOnly).`,
      dondeSeToca: `Configuración de sesión de ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad media · Esfuerzo bajo.',
      loQueNoDice: 'Solo observa las cookies creadas al entrar en la portada; una zona privada tras iniciar sesión podría usar otra configuración.'
    });
  }

  if (lista.filter((x) => x.panel === 'privacidad').length === 0) {
    lista.push({
      id: 'privacidad_ok',
      panel: 'privacidad',
      dominioMostrado: domReal,
      severidad: 'ok',
      titulo: 'Sin rastreadores externos ni cookies de sesión mal configuradas',
      subtituloNorma: 'Alineado con LSSI art. 22.2 y buenas prácticas',
      queEs: 'En la primera carga limpia con navegador real no se dispararon trackers conocidos ni cookies de sesión sin protección.',
      porQueImporta: 'Respeta la privacidad del ciudadano por defecto desde el primer segundo.',
      laNorma: 'Art. 22.2 LSSI-CE y RGPD.',
      pruebaTitulo: `0 trackers detectados y ${(web.cookies_previas || []).length} cookies iniciales revisadas`,
      pruebaContexto: `Captura con Playwright el ${fecha}.`,
      capturaLiteral: (web.cookies_previas || []).length
        ? web.cookies_previas.map((c) => `${c.nombre} (${c.gestor} · ${c.tipo})`).join('\n')
        : 'Ninguna cookie ni petición a rastreadores conocidos.',
      compruebaloTu: `Abre ${domReal} en incógnito con F12 -> Aplicación -> Cookies.`,
      comoSeArregla: 'Mantener este criterio al incorporar nuevos widgets, mapas o vídeos embebidos.',
      asiQuedaBien: 'Ya presenta una carga inicial limpia.',
      dondeSeToca: 'No requiere intervención.',
      esfuerzoPrioridad: 'Sin acción requerida.',
      loQueNoDice: 'Solo detecta rastreadores de nuestra lista conocida en la portada; scripts personalizados poco comunes podrían no estar catalogados.'
    });
  }

  // ================= 3. CABECERAS DE SEGURIDAD HTTP (PORTADA) =================
  const defCabeceras = [
    {
      id: 'hsts_ausente',
      key: 'hsts',
      rawKey: 'strict-transport-security',
      severidad: 'media',
      titulo: 'Falta la cabecera HSTS para forzar conexiones cifradas',
      subtituloNorma: 'ENS / RFC 6797 · protección contra degradación a HTTP',
      queEs: 'El servidor no envía la cabecera Strict-Transport-Security que obliga al navegador a usar siempre HTTPS en futuras visitas.',
      porQueImporta: 'En una red Wi-Fi pública comprometida, un atacante podría interceptar el primer intento de conexión HTTP antes de la redirección a HTTPS.',
      laNorma: 'Estándar IETF RFC 6797 y guías CCN-STIC del Esquema Nacional de Seguridad.',
      comoSeArregla: 'Añadir la cabecera "Strict-Transport-Security: max-age=31536000; includeSubDomains" en el servidor web o balanceador.',
      asiQuedaBien: 'El navegador recordará durante un año que jamás debe conectarse sin cifrar a este ayuntamiento.'
    },
    {
      id: 'csp_ausente',
      key: 'csp',
      rawKey: 'content-security-policy',
      severidad: 'media',
      titulo: 'Falta la cabecera Content-Security-Policy (CSP)',
      subtituloNorma: 'OWASP / W3C · barrera principal frente a ataques XSS',
      queEs: 'La web no le dice al navegador desde qué orígenes está permitido cargar JavaScript, estilos o imágenes.',
      porQueImporta: 'Si existiera un fallo de inyección de código (XSS), sin CSP el navegador ejecutará cualquier script externo que inyecte un atacante.',
      laNorma: 'Especificación W3C Content Security Policy Level 3 y recomendaciones OWASP.',
      comoSeArregla: 'Definir una política Content-Security-Policy empezando en modo "Report-Only" para no romper funcionalidades y luego pasarla a modo bloqueo.',
      asiQuedaBien: 'El navegador bloquea automáticamente cualquier script de orígenes no autorizados.'
    },
    {
      id: 'xframe_ausente',
      key: 'x_frame',
      rawKey: 'x-frame-options',
      severidad: 'baja',
      titulo: 'Falta la cabecera X-Frame-Options (riesgo de clickjacking)',
      subtituloNorma: 'RFC 7034 / OWASP · impide incrustar la web en iframes ajenos',
      queEs: 'El servidor no prohíbe explícitamente que otra web meta el portal del ayuntamiento dentro de un marco (<iframe>) invisible.',
      porQueImporta: 'Permite ataques de "clickjacking" (secuestro de clics), donde una web falsa superpone botones engañosos encima de una página legítima.',
      laNorma: 'RFC 7034 y estándar OWASP Secure Headers.',
      comoSeArregla: 'Añadir "X-Frame-Options: SAMEORIGIN" (o la directiva "frame-ancestors \'self\'" dentro de CSP).',
      asiQuedaBien: 'Solo el propio dominio del ayuntamiento podrá incrustar sus páginas en marcos.'
    },
    {
      id: 'xcontent_ausente',
      key: 'x_content_type',
      rawKey: 'x-content-type-options',
      severidad: 'baja',
      titulo: 'Falta la cabecera X-Content-Type-Options: nosniff',
      subtituloNorma: 'OWASP · buena práctica frente a MIME sniffing',
      queEs: 'El servidor no instruye al navegador a respetar estrictamente el tipo de archivo declarado (imagen, texto, script).',
      porQueImporta: 'Evita que el navegador "adivine" el tipo de un archivo subido (por ejemplo, un documento manipulado) y lo ejecute como código JavaScript.',
      laNorma: 'Estándar Fetch (WHATWG) y OWASP Secure Headers.',
      comoSeArregla: 'Añadir la cabecera "X-Content-Type-Options: nosniff" en la configuración global del servidor web.',
      asiQuedaBien: 'El navegador rechaza ejecutar cualquier archivo cuyo tipo MIME no corresponda.'
    }
  ];

  const faltanCab = defCabeceras.filter((h) => !cab[h.key]);
  faltanCab.forEach((h) => {
    const presentesTxt = Object.entries(cabRaw).map(([k, v]) => `${k}: ${v}`).join('\n') || '(ninguna cabecera de seguridad detectada)';
    lista.push({
      id: h.id,
      panel: 'cabeceras',
      dominioMostrado: domReal,
      severidad: h.severidad,
      titulo: h.titulo,
      subtituloNorma: h.subtituloNorma,
      queEs: h.queEs,
      porQueImporta: h.porQueImporta,
      laNorma: h.laNorma,
      pruebaTitulo: `Cabecera "${h.rawKey}" ausente en la respuesta principal`,
      pruebaContexto: `Respuesta HTTP de ${web.url_final || domReal}, leída el ${fecha}.`,
      capturaLiteral: `Buscado: ${h.rawKey} -> AUSENTE\n\nCabeceras de seguridad sí recibidas:\n${presentesTxt}`,
      compruebaloTu: `Ejecuta "curl -sI https://${domReal} | grep -i ${h.rawKey}" o abre F12 -> Red -> selecciona el documento principal -> Cabeceras de respuesta.`,
      comoSeArregla: h.comoSeArregla,
      asiQuedaBien: h.asiQuedaBien,
      dondeSeToca: `Servidor web (Apache/Nginx/IIS), proxy inverso o WAF de ${domReal}.`,
      esfuerzoPrioridad: `Prioridad ${h.severidad} · Esfuerzo bajo (configuración de servidor, salvo CSP que requiere pruebas).`,
      loQueNoDice: 'Solo revisa la respuesta de la portada; subdominios o aplicaciones internas podrían enviar cabeceras distintas.'
    });
  });

  if (faltanCab.length === 0 && web.accesible !== false) {
    lista.push({
      id: 'cabeceras_ok',
      panel: 'cabeceras',
      dominioMostrado: domReal,
      severidad: 'ok',
      titulo: 'Las 4 cabeceras defensivas principales están presentes',
      subtituloNorma: 'OWASP Secure Headers · buena práctica cumplida',
      queEs: 'El servidor envía HSTS, CSP, X-Frame-Options y X-Content-Type-Options en la respuesta HTTP.',
      porQueImporta: 'Añade capas defensivas directamente en el navegador del ciudadano.',
      laNorma: 'OWASP Secure Headers Project.',
      pruebaTitulo: '4 de 4 cabeceras verificadas en la respuesta HTTP',
      pruebaContexto: `Captura del ${fecha}.`,
      capturaLiteral: Object.entries(cabRaw).map(([k, v]) => `${k}: ${v}`).join('\n') || 'HSTS, CSP, X-Frame-Options y X-Content-Type-Options presentes.',
      compruebaloTu: `Ejecuta "curl -sI https://${domReal}" y revisa las cabeceras de respuesta.`,
      comoSeArregla: 'No requiere cambios urgentes; conviene revisar periódicamente que la CSP no contenga "unsafe-inline" innecesarios.',
      asiQuedaBien: 'Todas las cabeceras básicas ya están activas.',
      dondeSeToca: 'No requiere intervención.',
      esfuerzoPrioridad: 'Sin acción requerida.',
      loQueNoDice: 'Comprueba la presencia de la cabecera CSP, pero no audita si su política interna es laxa (por ejemplo, permitiendo comodines "*").'
    });
  }

  // ================= 4. SEDE ELECTRÓNICA =================
  if (!sede.detectada) {
    lista.push({
      id: 'sede_no_estandar',
      panel: 'sede',
      dominioMostrado: sede.dominio || `sede.${domReal}`,
      severidad: 'baja',
      titulo: `No se pudo localizar automáticamente la Sede Electrónica`,
      subtituloNorma: 'Informativo · no se halló enlace claro en portada ni patrón estándar',
      queEs: `Ni el rastreo de enlaces de la portada ni los patrones habituales (sede.${domReal}, *.sedelectronica.es) devolvieron una sede activa.`,
      porQueImporta: 'Dificulta que el ciudadano encuentre el registro electrónico oficial de forma directa y verificable.',
      laNorma: 'Ley 40/2015 (LRJSP) sobre identificación y acceso seguro a las sedes electrónicas.',
      pruebaTitulo: `Sin enlace de sede detectado en ${domReal} ni respuesta en sede.${domReal}`,
      pruebaContexto: `Rastreo de portada y prueba TLS puerto 443 realizada el ${fecha}.`,
      capturaLiteral: `Portada: sin enlace etiquetado como Sede Electrónica\nTLS sede.${domReal}:443 -> Sin respuesta`,
      compruebaloTu: `Entra en https://${domReal} y busca manualmente el enlace a la Sede Electrónica o Carpeta Ciudadana.`,
      comoSeArregla: 'Publicar un enlace claro en portada con el texto "Sede Electrónica" y, a ser posible, bajo un subdominio oficial del ayuntamiento.',
      asiQuedaBien: 'Cualquier ciudadano y auditor localiza la sede oficial en un clic desde la portada.',
      dondeSeToca: `Portada web y DNS de ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad baja · Esfuerzo bajo.',
      loQueNoDice: 'No significa que el ayuntamiento carezca de sede electrónica; puede estar enlazada mediante una imagen sin texto alternativo o bajo una ruta interna.'
    });
  } else {
    const sedeDom = sede.dominio;
    const sedeUrl = sede.url || `https://${sedeDom}`;
    const sedeWeb = sede.web || {};
    const sedeCab = sedeWeb.cabeceras || {};
    const sedeCabRaw = sedeWeb.cabeceras_raw || {};
    const sedeCookiesRaw = sedeWeb.set_cookies_raw || [];

    const sslSedeMal = !sede.ssl || !sede.ssl.valido;
    const sslSedePronto = sede.ssl && sede.ssl.valido && sede.ssl.dias_restantes <= 30;
    lista.push({
      id: sslSedeMal ? 'sede_ssl_invalido' : (sslSedePronto ? 'sede_ssl_pronto' : 'sede_ssl_ok'),
      panel: 'sede',
      dominioMostrado: sedeDom,
      severidad: sslSedeMal ? 'alta' : (sslSedePronto ? 'media' : 'ok'),
      titulo: sslSedeMal
        ? `Error en el certificado HTTPS de la Sede Electrónica`
        : sslSedePronto
          ? `El certificado SSL de la Sede caduca en ${sede.ssl.dias_restantes} días`
          : `Certificado SSL de la Sede vigente (${sede.ssl.dias_restantes} días) · ${sede.plataforma || 'Sede oficial'}`,
      subtituloNorma: 'Ley 40/2015 (LRJSP) · certificado de sede electrónica',
      queEs: `Sede localizada en ${sedeDom} (${sede.origen || 'automático'}) gestionada mediante "${sede.plataforma || 'plataforma web'}".`,
      porQueImporta: 'En la Sede Electrónica los vecinos firman con DNIe/Cl@ve y envían documentos oficiales; el cifrado TLS ininterrumpido es crítico.',
      laNorma: 'Art. 38 de la Ley 40/2015 (LRJSP) y Esquema Nacional de Seguridad.',
      pruebaTitulo: sslSedeMal
        ? `Fallo al validar SSL en ${sedeDom}:443`
        : `Certificado válido hasta ${sede.ssl.caduca || 'fecha registrada'} (${sede.ssl.dias_restantes} días)`,
      pruebaContexto: `Handshake TLS directo al puerto 443 de ${sedeDom} el ${fecha}.`,
      capturaLiteral: sslSedeMal
        ? `URL: ${sedeUrl}\nError SSL: ${sede.ssl?.error || 'Certificado no válido'}`
        : `URL: ${sedeUrl}\nPlataforma: ${sede.plataforma || 'N/D'}\nEmisor SSL: ${sede.ssl.emisor || 'N/D'}\nCaduca: ${sede.ssl.caduca || 'N/D'} (${sede.ssl.dias_restantes} días)`,
      compruebaloTu: `Abre ${sedeUrl} en tu navegador y pulsa en el candado junto a la dirección para inspeccionar el certificado.`,
      comoSeArregla: sslSedeMal || sslSedePronto
        ? `Renovar el certificado SSL de ${sedeDom} junto con el proveedor (${sede.plataforma || 'soporte técnico'}).`
        : 'Mantener la renovación automatizada antes de la fecha de vencimiento.',
      asiQuedaBien: 'Trámites ciudadanos siempre cifrados y verificables.',
      dondeSeToca: `Servidor de la sede (${sedeDom}) / proveedor ${sede.plataforma || ''}.`,
      esfuerzoPrioridad: sslSedeMal || sslSedePronto ? 'Prioridad alta · Esfuerzo bajo.' : 'Sin acción requerida.',
      loQueNoDice: 'No prueba el inicio de sesión interno con Cl@ve o certificado digital; solo analiza el acceso público y el cifrado.'
    });

    if (sedeWeb.accesible) {
      const faltanSede = [
        !sedeCab.hsts && 'HSTS (Strict-Transport-Security)',
        !sedeCab.csp && 'CSP (Content-Security-Policy)',
        !sedeCab.x_frame && 'X-Frame-Options',
        !sedeCab.x_content_type && 'X-Content-Type-Options'
      ].filter(Boolean);

      const presentesSede = Object.entries(sedeCabRaw).map(([k, v]) => `${k}: ${v}`).join('\n') || '(ninguna de las 4 cabeceras detectada)';

      if (faltanSede.length > 0) {
        lista.push({
          id: 'sede_cabeceras_faltan',
          panel: 'sede',
          dominioMostrado: sedeDom,
          severidad: faltanSede.length >= 3 ? 'alta' : 'media',
          titulo: `A la Sede Electrónica le faltan ${faltanSede.length} cabecera(s) de seguridad HTTP`,
          subtituloNorma: 'ENS / OWASP Secure Headers · protección del portal de trámites',
          queEs: `El servidor de la sede (${sedeDom}) no envía: ${faltanSede.join(', ')}.`,
          porQueImporta: 'Una Sede Electrónica maneja datos especialmente sensibles; carecer de cabeceras como HSTS, CSP o X-Frame-Options debilita la defensa frente a degradación de tráfico, XSS o clickjacking.',
          laNorma: 'Esquema Nacional de Seguridad (ENS) y guías OWASP Secure Headers.',
          pruebaTitulo: `${4 - faltanSede.length} de 4 cabeceras presentes en ${sedeDom}`,
          pruebaContexto: `Respuesta HTTP de ${sedeUrl} capturada con Playwright el ${fecha}.`,
          capturaLiteral: `Faltan:\n- ${faltanSede.join('\n- ')}\n\nCabeceras sí recibidas:\n${presentesSede}`,
          compruebaloTu: `Ejecuta "curl -sI ${sedeUrl}" o abre F12 -> Red -> selecciona la petición principal de la sede y revisa las cabeceras de respuesta.`,
          comoSeArregla: `Solicitar al responsable técnico de la sede (${sede.plataforma || sedeDom}) activar las cabeceras faltantes en el servidor o balanceador.`,
          asiQuedaBien: 'Las 4 cabeceras defensivas activas en el portal donde el ciudadano presenta instancias y documentos.',
          dondeSeToca: `Infraestructura de ${sedeDom} (${sede.plataforma || 'proveedor de sede'}).`,
          esfuerzoPrioridad: `Prioridad ${faltanSede.length >= 3 ? 'alta' : 'media'} · Si la sede usa una plataforma común (${sede.plataforma || 'SaaS'}), arreglarlo beneficia a todos los ayuntamientos que la usan.`,
          loQueNoDice: 'Solo inspecciona la página inicial de la sede; pasarelas de firma internas podrían enviar cabeceras distintas.'
        });
      } else {
        lista.push({
          id: 'sede_cabeceras_ok',
          panel: 'sede',
          dominioMostrado: sedeDom,
          severidad: 'ok',
          titulo: 'La Sede Electrónica envía las 4 cabeceras de seguridad HTTP',
          subtituloNorma: 'OWASP Secure Headers · correcto',
          queEs: `El servidor de ${sedeDom} devuelve HSTS, CSP, X-Frame-Options y X-Content-Type-Options.`,
          porQueImporta: 'Refuerza la seguridad del navegador mientras el vecino realiza trámites electrónicos.',
          laNorma: 'OWASP Secure Headers y ENS.',
          pruebaTitulo: `4/4 cabeceras defensivas verificadas en ${sedeDom}`,
          pruebaContexto: `Captura HTTP del ${fecha}.`,
          capturaLiteral: presentesSede,
          compruebaloTu: `Ejecuta "curl -sI ${sedeUrl}".`,
          comoSeArregla: 'No requiere cambios urgentes.',
          asiQuedaBien: 'Configuración de cabeceras defensivas completa.',
          dondeSeToca: 'No requiere intervención.',
          esfuerzoPrioridad: 'Sin acción requerida.',
          loQueNoDice: 'No evalúa si las directivas internas de CSP son estrictas o permisivas.'
        });
      }

      if ((sedeWeb.trackers || []).length > 0) {
        const empSede = [...new Set(sedeWeb.trackers.map((t) => t.empresa))].join(', ');
        lista.push({
          id: 'sede_trackers_previos',
          panel: 'sede',
          dominioMostrado: sedeDom,
          severidad: 'alta',
          titulo: `La Sede Electrónica carga ${sedeWeb.trackers.length} rastreador(es) de terceros sin consentimiento`,
          subtituloNorma: 'LSSI art. 22.2 y RGPD · especialmente sensible en sede electrónica',
          queEs: `Al abrir la sede oficial (${sedeDom}) sin aceptar cookies, se envían datos automáticamente a ${empSede}.`,
          porQueImporta: 'Una Sede Electrónica es un registro público oficial donde se realizan trámites privados: no debería informar a empresas externas de qué ciudadanos acceden.',
          laNorma: 'Art. 22.2 LSSI-CE, RGPD y criterio de la AEPD.',
          pruebaTitulo: `${sedeWeb.trackers.length} petición(es) a rastreadores al abrir ${sedeDom}`,
          pruebaContexto: `Captura Playwright sin interacción sobre ${sedeUrl} el ${fecha}.`,
          capturaLiteral: sedeWeb.trackers.map((t) => `[${t.empresa}] ${t.nombre} -> ${t.url}`).join('\n'),
          compruebaloTu: `Abre ${sedeUrl} en ventana incógnito con F12 -> Red (Network) sin tocar el banner.`,
          comoSeArregla: 'Retirar completamente la analítica de terceros de la Sede Electrónica o bloquearla hasta consentimiento expreso.',
          asiQuedaBien: 'Cero peticiones a empresas de publicidad o analítica externa dentro de la Sede Electrónica.',
          dondeSeToca: `Plantilla de la sede en ${sede.plataforma || sedeDom}.`,
          esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo.',
          loQueNoDice: 'Solo revisa la pantalla de acceso público de la sede.'
        });
      }

      const sedeSesionDebil = sedeCookiesRaw.filter(
        (c) => c.es_sesion && (!c.tiene_samesite || !c.tiene_secure || !c.tiene_httponly)
      );
      if (sedeSesionDebil.length > 0) {
        const c0 = sedeSesionDebil[0];
        const faltanFlags = [
          !c0.tiene_secure && 'Secure',
          !c0.tiene_httponly && 'HttpOnly',
          !c0.tiene_samesite && 'SameSite'
        ].filter(Boolean).join(', ');
        const soloSameSite = !c0.tiene_samesite && c0.tiene_secure && c0.tiene_httponly;

        lista.push({
          id: 'sede_cookie_sesion_debil',
          panel: 'sede',
          dominioMostrado: sedeDom,
          severidad: soloSameSite ? 'baja' : 'media',
          titulo: `Cookie de sesión de la Sede (${c0.nombre}) sin atributo(s): ${faltanFlags}`,
          subtituloNorma: 'RFC 6265bis / OWASP · protección de sesiones en trámites',
          queEs: `La Sede Electrónica entrega la cookie de sesión "${c0.nombre}" omitiendo ${faltanFlags}.`,
          porQueImporta: 'En una sede donde se inician sesiones con identidad legal del ciudadano, las cookies de sesión deben llevar siempre Secure, HttpOnly y SameSite explícito.',
          laNorma: 'Estándar IETF RFC 6265bis y guías OWASP Session Management.',
          pruebaTitulo: `Cabecera Set-Cookie de ${c0.nombre} en ${sedeDom} sin ${faltanFlags}`,
          pruebaContexto: `Respuesta HTTP de ${sedeUrl} leída el ${fecha}.`,
          capturaLiteral: sedeSesionDebil.map((c) => `Set-Cookie: ${c.nombre}=▒▒▒; ${c.atributos_raw}`).join('\n'),
          compruebaloTu: `Abre ${sedeUrl} con F12 -> Red -> selecciona la primera respuesta -> mira "set-cookie" para ${c0.nombre}.`,
          comoSeArregla: `Configurar el servidor de aplicaciones de la sede para emitir ${c0.nombre} con "Secure; HttpOnly; SameSite=Lax".`,
          asiQuedaBien: `Set-Cookie: ${c0.nombre}=▒▒▒; Path=/; Secure; HttpOnly; SameSite=Lax`,
          dondeSeToca: `Servidor de aplicaciones de ${sedeDom} (${sede.plataforma || 'proveedor de sede'}).`,
          esfuerzoPrioridad: `Prioridad ${soloSameSite ? 'baja' : 'media'} · Esfuerzo bajo.`,
          loQueNoDice: 'Se analiza la cookie emitida antes de autenticarse; al iniciar sesión con Cl@ve/DNIe el servidor debería regenerar la sesión con todas las banderas.'
        });
      } else if ((sedeWeb.trackers || []).length === 0) {
        lista.push({
          id: 'sede_privacidad_ok',
          panel: 'sede',
          dominioMostrado: sedeDom,
          severidad: 'ok',
          titulo: 'Sede Electrónica limpia de rastreadores y con cookies de sesión correctas',
          subtituloNorma: 'LSSI / RGPD / OWASP · correcto',
          queEs: `Al abrir ${sedeDom} no se dispararon trackers externos y las cookies de sesión emitidas cumplen las banderas de seguridad.`,
          porQueImporta: 'Protege tanto la privacidad del trámite como la seguridad de la sesión.',
          laNorma: 'Art. 22.2 LSSI-CE y RFC 6265bis.',
          pruebaTitulo: `0 trackers y ${(sedeWeb.cookies_previas || []).length} cookies revisadas en ${sedeDom}`,
          pruebaContexto: `Captura Playwright el ${fecha}.`,
          capturaLiteral: sedeCookiesRaw.length
            ? sedeCookiesRaw.map((c) => `Set-Cookie: ${c.nombre}=▒▒▒; ${c.atributos_raw}`).join('\n')
            : 'Sin trackers ni cookies de sesión inseguras en la entrada de la sede.',
          compruebaloTu: `Abre ${sedeUrl} en incógnito con F12 -> Red y Aplicación -> Cookies.`,
          comoSeArregla: 'No requiere intervención.',
          asiQuedaBien: 'La entrada a la Sede Electrónica respeta la privacidad y seguridad básica.',
          dondeSeToca: 'No requiere intervención.',
          esfuerzoPrioridad: 'Sin acción requerida.',
          loQueNoDice: 'Solo analiza la portada pública de la sede sin iniciar sesión con certificado digital.'
        });
      }
    }
  }

  // ================= 5. ACCESIBILIDAD Y RENDIMIENTO (LIGHTHOUSE) =================
  if (ps.accesibilidad != null) {
    if (ps.accesibilidad < 85) {
      lista.push({
        id: 'accesibilidad_baja',
        panel: 'pagespeed',
        dominioMostrado: domReal,
        severidad: ps.accesibilidad < 65 ? 'alta' : 'media',
        titulo: `Accesibilidad móvil mejorable (${ps.accesibilidad}/100 en Lighthouse)`,
        subtituloNorma: 'Real Decreto 1112/2018 · obligatorio para webs públicas',
        queEs: `La auditoría automática de Google Lighthouse detecta barreras de accesibilidad en móvil (contraste insuficiente, botones sin etiqueta o imágenes sin texto alternativo).`,
        porQueImporta: 'Dificulta que personas mayores, con baja visión o que usan lectores de pantalla puedan consultar bandos o trámites del ayuntamiento.',
        laNorma: 'Real Decreto 1112/2018 sobre accesibilidad de los sitios web y aplicaciones para dispositivos móviles del sector público (norma UNE-EN 301 549).',
        pruebaTitulo: `Puntuación Lighthouse Móvil: Accesibilidad ${ps.accesibilidad}/100 · Rendimiento ${ps.rendimiento}/100`,
        pruebaContexto: `Consulta a Google PageSpeed Insights API v5 (estrategia móvil) el ${fecha}.`,
        capturaLiteral: `Lighthouse Mobile (${domReal})\n- Accessibility: ${ps.accesibilidad}/100\n- Performance:   ${ps.rendimiento}/100`,
        compruebaloTu: `Entra en pagespeed.web.dev, introduce https://${domReal} y revisa el desglose de "Accesibilidad" en la pestaña Móvil.`,
        comoSeArregla: 'Corregir contrastes de color (ratio mínimo 4.5:1), añadir atributos alt descriptivos en imágenes, etiquetas en formularios y orden lógico de encabezados.',
        asiQuedaBien: 'Una nota igual o superior a 90/100 en Lighthouse móvil facilita el uso a toda la población.',
        dondeSeToca: `Tema visual (HTML/CSS) y gestor de contenidos de ${domReal}.`,
        esfuerzoPrioridad: 'Prioridad alta (obligación legal) · Esfuerzo medio.',
        loQueNoDice: 'Las herramientas automáticas como Lighthouse solo detectan alrededor del 30-40 % de los problemas de accesibilidad; una certificación completa requiere revisión manual.'
      });
    } else {
      lista.push({
        id: 'accesibilidad_ok',
        panel: 'pagespeed',
        dominioMostrado: domReal,
        severidad: 'ok',
        titulo: `Buena nota automática de accesibilidad (${ps.accesibilidad}/100)`,
        subtituloNorma: 'RD 1112/2018 · controles automáticos superados',
        queEs: `Google Lighthouse otorga ${ps.accesibilidad}/100 en accesibilidad móvil y ${ps.rendimiento}/100 en rendimiento.`,
        porQueImporta: 'Indica un buen cuidado en contrastes, estructura HTML y etiquetado para tecnologías de apoyo.',
        laNorma: 'Real Decreto 1112/2018.',
        pruebaTitulo: `Accesibilidad ${ps.accesibilidad}/100 · Rendimiento ${ps.rendimiento}/100`,
        pruebaContexto: `API Google PageSpeed Insights (móvil) el ${fecha}.`,
        capturaLiteral: `Accessibility: ${ps.accesibilidad}/100\nPerformance:   ${ps.rendimiento}/100`,
        compruebaloTu: `Comprueba https://${domReal} en pagespeed.web.dev.`,
        comoSeArregla: ps.rendimiento < 50 ? 'Aunque la accesibilidad es buena, conviene optimizar el peso de imágenes para mejorar la velocidad móvil.' : 'Mantener las buenas prácticas al subir nuevos contenidos y PDFs.',
        asiQuedaBien: 'Portal usable y rápido en teléfonos móviles.',
        dondeSeToca: `Gestor de contenidos de ${domReal}.`,
        esfuerzoPrioridad: 'Mantenimiento continuo.',
        loQueNoDice: 'No evalúa si los PDFs adjuntos (bandos, subvenciones) son accesibles ni realiza pruebas manuales con lector de pantalla.'
      });
    }
  }

  // ================= 6. SSL Y LIBRERÍAS FRONTEND =================
  if (ssl.redireccion_sin_certificado) {
    const domEnt = ssl.dominio_entrada || dom;
    const hostFin = ssl.host_final || domReal;
    lista.push({
      id: 'ssl_redireccion_sin_certificado',
      panel: 'codigo_ssl',
      dominioMostrado: `${domEnt} → ${hostFin}`,
      severidad: 'media',
      titulo: `La dirección ${domEnt} redirige sin certificado válido hacia la web real (${hostFin})`,
      subtituloNorma: 'ENS · certificado incompleto en redirección (Hostname mismatch)',
      queEs: `La web real del ayuntamiento (${hostFin}) sí tiene un certificado HTTPS válido (${ssl.dias_restantes} días), pero la dirección de entrada o dominio antiguo (${domEnt}) redirige sin un certificado que cubra su nombre.`,
      porQueImporta: 'Quien entre desde un enlace antiguo, un buscador o teclee la dirección sin "www." se encuentra una pantalla roja de advertencia ("La conexión no es privada") antes de llegar a la web oficial, generando desconfianza y bloqueando el acceso a muchos vecinos.',
      laNorma: 'Esquema Nacional de Seguridad (protección de comunicaciones) y buenas prácticas de gestión de dominios TLS (RFC 2818 / RFC 9110).',
      pruebaTitulo: `Fallo TLS en ${domEnt}:443 · Certificado sí válido en destino ${hostFin}`,
      pruebaContexto: `Doble comprobación TLS (entrada y destino tras redirección) realizada el ${fecha}.`,
      capturaLiteral: `1) Dirección de entrada (${domEnt}:443):\n   ${ssl.error_entrada || 'Hostname mismatch / certificado no válido para este nombre'}\n\n2) Web real tras redirección (${hostFin}:443):\n   Válido · Emisor: ${ssl.emisor || 'CA'} · Caduca: ${ssl.caduca || 'N/D'} (${ssl.dias_restantes} días)`,
      compruebaloTu: `Abre https://${domEnt} en el navegador: verás el aviso de certificado no confiable, y si avanzas igualmente comprobarás que te redirige a https://${hostFin} ya con candado válido.`,
      comoSeArregla: `Incluir ambos nombres (${domEnt} y ${hostFin}) dentro del mismo certificado SSL mediante SAN (Subject Alternative Name / multidominio), o emitir un certificado gratuito (Let's Encrypt) dedicado a la redirección 301.`,
      asiQuedaBien: `Tanto https://${domEnt} como https://${hostFin} cargan con candado válido y redirigen sin pantallas de advertencia.`,
      dondeSeToca: `Servidor web o proxy inverso encargado de la redirección de ${domEnt}.`,
      esfuerzoPrioridad: 'Prioridad media · Esfuerzo bajo (renovar el certificado incluyendo el dominio antiguo o la versión sin www.).',
      loQueNoDice: 'El resto de apartados de esta auditoría (cabeceras, cookies, sede y accesibilidad) se han evaluado sobre la web real actual tras la redirección.'
    });
  }

  if (!ssl.valido || (ssl.dias_restantes != null && ssl.dias_restantes <= 30)) {
    lista.push({
      id: !ssl.valido ? 'ssl_invalido' : 'ssl_caduca_pronto',
      panel: 'codigo_ssl',
      dominioMostrado: ssl.host_final || domReal,
      severidad: !ssl.valido ? 'alta' : 'media',
      titulo: !ssl.valido
        ? 'El certificado HTTPS principal falla o no es válido'
        : `El certificado HTTPS principal caduca en ${ssl.dias_restantes} días`,
      subtituloNorma: 'ENS · cifrado en tránsito obligatorio',
      queEs: !ssl.valido
        ? `No se pudo establecer una conexión HTTPS válida con ${domReal}.`
        : `El certificado SSL actual de ${ssl.host_final || domReal} vence muy pronto (${ssl.caduca || ssl.dias_restantes + ' días'}).`,
      porQueImporta: 'Un certificado caducado o inválido muestra una pantalla roja de peligro al vecino y bloquea el acceso a la web.',
      laNorma: 'Esquema Nacional de Seguridad (protección de las comunicaciones).',
      pruebaTitulo: !ssl.valido ? `Error TLS en ${dom}:443` : `Caducidad próxima: ${ssl.dias_restantes} días`,
      pruebaContexto: `Handshake TLS directo al puerto 443 el ${fecha}.`,
      capturaLiteral: ssl.valido
        ? `Host: ${ssl.host_final || domReal}\nEmisor: ${ssl.emisor}\nCaduca: ${ssl.caduca} (${ssl.dias_restantes} días)`
        : `Error TLS: ${ssl.error || 'No responde o certificado no confiable'}`,
      compruebaloTu: `Abre https://${ssl.host_final || domReal} y pulsa el candado junto a la dirección web.`,
      comoSeArregla: 'Instalar un certificado válido y automatizar su renovación (por ejemplo con ACME / Let\'s Encrypt o alertas internas de vencimiento).',
      asiQuedaBien: 'Conexión cifrada ininterrumpida y renovación automática.',
      dondeSeToca: `Servidor web o balanceador de ${ssl.host_final || domReal}.`,
      esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo.',
      loQueNoDice: 'No analiza el listado completo de cifrados TLS débiles (como TLS 1.0/1.1), para lo cual sirve SSL Labs.'
    });
  }

  const libsMalas = (web.librerias || []).filter((l) => l.estado === 'critico' || l.estado === 'mejorable');
  libsMalas.forEach((lib) => {
    lista.push({
      id: `libreria_obsoleta_${lib.nombre.toLowerCase()}`,
      panel: 'codigo_ssl',
      dominioMostrado: domReal,
      severidad: lib.estado === 'critico' ? 'alta' : 'media',
      titulo: `Usa ${lib.nombre} v${lib.version} (versión obsoleta o sin soporte)`,
      subtituloNorma: 'ENS · gestión de vulnerabilidades en software público',
      queEs: `La portada carga ${lib.nombre} en su versión ${lib.version}, que ya ha superado su ciclo de mantenimiento oficial.`,
      porQueImporta: lib.detalle,
      laNorma: 'Esquema Nacional de Seguridad (mantenimiento y actualización de software) y avisos CVE públicos.',
      pruebaTitulo: `Script detectado en el DOM: ${lib.nombre} v${lib.version}`,
      pruebaContexto: `Etiqueta <script src="..."> extraída del HTML renderizado de ${domReal} el ${fecha}.`,
      capturaLiteral: `<script src="${lib.src}"></script>`,
      compruebaloTu: `Abre ${domReal}, pulsa Ctrl+U (Ver código fuente) o F12 -> Elementos y busca "${lib.nombre.toLowerCase()}".`,
      comoSeArregla: `Actualizar ${lib.nombre} a su rama estable actual (jQuery 3.7+ o Bootstrap 5.3+) y probar que los menús y formularios siguen funcionando.`,
      asiQuedaBien: 'Todas las dependencias servidas al navegador cuentan con parches de seguridad vigentes.',
      dondeSeToca: `Plantilla frontend o gestor de contenidos (WordPress, Liferay, Drupal...) de ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad media-alta · Esfuerzo medio (requiere probar compatibilidad visual).',
      loQueNoDice: 'Detectar una librería antigua demuestra falta de mantenimiento, pero no prueba por sí solo que la web sea explotable hoy (depende de cómo la use el código).'
    });
  });

  if (lista.filter((x) => x.panel === 'codigo_ssl').length === 0) {
    lista.push({
      id: 'codigo_ssl_ok',
      panel: 'codigo_ssl',
      dominioMostrado: domReal,
      severidad: 'ok',
      titulo: `Certificado HTTPS vigente (${ssl.dias_restantes} días) y sin librerías vulnerables detectadas`,
      subtituloNorma: 'Correcto según las comprobaciones aplicadas',
      queEs: `El certificado SSL emitido por ${ssl.emisor || 'CA válida'} está en vigor y no se hallaron versiones antiguas de jQuery o Bootstrap.`,
      porQueImporta: 'Garantiza cifrado activo y reduce la superficie de ataque en el navegador del ciudadano.',
      laNorma: 'Buenas prácticas ENS / OWASP.',
      pruebaTitulo: `SSL válido (${ssl.dias_restantes} días) · ${(web.librerias || []).length} librerías revisadas`,
      pruebaContexto: `Comprobación TLS + DOM del ${fecha}.`,
      capturaLiteral: `SSL Emisor: ${ssl.emisor || 'N/D'} (quedan ${ssl.dias_restantes} días)\nLibrerías: ${(web.librerias || []).map((l) => `${l.nombre} v${l.version} [${l.estado}]`).join(', ') || 'Ninguna jQuery/Bootstrap expuesta'}`,
      compruebaloTu: `Pulsa el candado en https://${domReal} y revisa los scripts en F12 -> Fuentes.`,
      comoSeArregla: 'Mantener las actualizaciones periódicas del gestor de contenidos y certificados.',
      asiQuedaBien: 'Ya está en buen estado.',
      dondeSeToca: 'No requiere intervención.',
      esfuerzoPrioridad: 'Sin acción requerida.',
      loQueNoDice: 'Si la web empaqueta sus librerías minificadas sin número de versión en el nombre del archivo, el detector automático podría no identificar la versión.'
    });
  }

  return lista;
}

function MapaAsturias({ geojson, datos, onSeleccionar }) {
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
      (offY + (maxLat - lat) * escala).toFixed(1)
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
        ayto,
        d
      };
    });

    return { W, H, items };
  }, [geojson, porDominio, porNombre]);

  const manejarMovimiento = (e, item) => {
    const rect = contenedorRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHoverInfo({
      item,
      x: Math.min(Math.max(e.clientX - rect.left, 90), rect.width - 90),
      y: Math.max(e.clientY - rect.top - 14, 48)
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
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Óptimo ≥ 75 ({resumen.ok})
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Mejorable 45–74 ({resumen.mej})
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Crítico &lt; 45 ({resumen.crit})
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
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-20 bg-slate-950/95 border border-slate-700 rounded-xl px-3.5 py-2 shadow-xl backdrop-blur-sm min-w-[155px]"
            >
              <div className="font-semibold text-sm text-white">{hoverInfo.item.nombre}</div>
              {hoverInfo.item.ayto ? (
                <div className="flex items-center gap-2 mt-0.5">
                  <span className={`font-bold text-sm ${colorNota(hoverInfo.item.ayto.score)}`}>
                    {hoverInfo.item.ayto.score}/100
                  </span>
                  <BadgeDelta delta={hoverInfo.item.ayto.delta} />
                </div>
              ) : (
                <div className="text-xs text-slate-400">Sin datos</div>
              )}
            </div>
          )}

          {tocado?.ayto && (
            <div className="mt-3 flex items-center justify-between gap-3 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 sm:hidden">
              <div>
                <div className="font-semibold text-sm text-white">{tocado.ayto.municipio}</div>
                <div className="flex items-center gap-2 text-xs">
                  <span className={`font-bold ${colorNota(tocado.ayto.score)}`}>{tocado.ayto.score}/100</span>
                  <BadgeDelta delta={tocado.ayto.delta} />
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
          El mapa geográfico aparecerá automáticamente en cuanto se complete el próximo escaneo de GitHub Actions (`asturias_concejos.geojson`).
        </div>
      )}
    </section>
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
    y: PAD_Y + ((100 - p.score) / 100) * (H - PAD_Y * 2)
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

export default function App() {
  const [datos, setDatos] = useState([]);
  const [historico, setHistorico] = useState({ concejos: {}, eventos: [] });
  const [geojson, setGeojson] = useState(null);
  const [pestana, setPestana] = useState('ranking');
  const [busqueda, setBusqueda] = useState('');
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

  const filtrados = datos.filter(
    (d) =>
      d.municipio.toLowerCase().includes(busqueda.toLowerCase()) ||
      d.dominio.toLowerCase().includes(busqueda.toLowerCase()) ||
      (d.dominio_real || '').toLowerCase().includes(busqueda.toLowerCase())
  );

  const descargarPDF = (ayto) => {
    const doc = new jsPDF();
    const hallazgos = generarHallazgos(ayto).filter((h) => h.severidad !== 'ok');
    const domMostrar = ayto.dominio_real && ayto.dominio_real !== ayto.dominio
      ? `${ayto.dominio_real} (vía ${ayto.dominio})`
      : ayto.dominio;
    let y = 18;

    const nuevaLinea = (texto, tam = 9, negrita = false, x = 15, saltoExtra = 2) => {
      doc.setFont(undefined, negrita ? 'bold' : 'normal');
      doc.setFontSize(tam);
      const lineas = doc.splitTextToSize(texto, 195 - x);
      if (y + lineas.length * (tam * 0.45) > 280) {
        doc.addPage();
        y = 18;
      }
      doc.text(lineas, x, y);
      y += lineas.length * (tam * 0.45) + saltoExtra;
    };

    nuevaLinea('INFORME TÉCNICO DE AUDITORÍA WEB PÚBLICA (OSINT)', 13, true, 15, 3);
    nuevaLinea(`Organismo: Ayuntamiento de ${ayto.municipio} (${domMostrar})`, 10, false, 15, 1.5);
    if (ayto.sede?.detectada) {
      nuevaLinea(`Sede Electrónica: ${ayto.sede.dominio} (${ayto.sede.plataforma || 'Sede oficial'})`, 10, false, 15, 1.5);
    }
    nuevaLinea(`Fecha de análisis: ${ayto.fecha} | Puntuación global: ${ayto.score}/100`, 9.5, false, 15, 4);
    doc.line(15, y - 2, 195, y - 2);
    y += 3;

    nuevaLinea('1. QUÉ SE HA ANALIZADO (ALCANCE)', 11, true, 15, 2.5);
    [
      '• Seguridad del correo institucional (registros DNS SPF y política DMARC).',
      '• Privacidad en primera carga sin consentimiento (cookies previas, banderas de sesión y trackers de terceros).',
      '• Cabeceras defensivas HTTP del portal (HSTS, CSP, X-Frame-Options y X-Content-Type-Options).',
      '• Sede Electrónica (localización, cifrado SSL, cabeceras HTTP y privacidad en el portal de trámites).',
      '• Accesibilidad y rendimiento móvil mediante auditoría automática Google Lighthouse.',
      '• Vigencia del certificado HTTPS (entrada y destino tras redirección) y librerías frontend obsoletas.'
    ].forEach((item) => nuevaLinea(item, 9, false, 18, 1.5));
    y += 3;

    nuevaLinea(`2. QUÉ SE HA ENCONTRADO (${hallazgos.length} HALLAZGO${hallazgos.length === 1 ? '' : 'S'})`, 11, true, 15, 2.5);
    if (hallazgos.length === 0) {
      nuevaLinea('No se han detectado incidencias en las comprobaciones automáticas realizadas.', 9.5, false, 18, 4);
    } else {
      hallazgos.forEach((h, i) => {
        nuevaLinea(`${i + 1}. [Gravedad ${h.severidad.toUpperCase()}] ${h.titulo}`, 9.5, true, 18, 1);
        nuevaLinea(`Evidencia (${h.dominioMostrado || ayto.dominio_real || ayto.dominio}): ${h.pruebaTitulo}.`, 8.8, false, 22, 3);
      });
      y += 2;

      nuevaLinea('3. RIESGOS DETECTADOS Y POR QUÉ DEBEN CORREGIRSE', 11, true, 15, 2.5);
      hallazgos.forEach((h, i) => {
        nuevaLinea(`${i + 1}. ${h.titulo}`, 9.5, true, 18, 1);
        nuevaLinea(`Peligro / impacto: ${h.porQueImporta}`, 8.8, false, 22, 1);
        nuevaLinea(`Motivo normativo o técnico: ${h.laNorma}`, 8.8, false, 22, 3);
      });
    }

    doc.save(`Informe_${ayto.municipio.replace(/\s+/g, '_')}.pdf`);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-5 md:p-10 font-sans antialiased">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-400">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Auditor Municipal · 78 Concejos de Asturias</h1>
              <p className="text-sm text-slate-400">Auditoría pública automatizada de portales y Sedes Electrónicas</p>
            </div>
          </div>
          {seleccionado && (
            <button
              onClick={() => setSeleccionado(null)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Volver al Mapa y Ranking
            </button>
          )}
        </header>

        {!seleccionado ? (
          <div className="space-y-6">
            <MapaAsturias geojson={geojson} datos={datos} onSeleccionar={setSeleccionado} />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex bg-slate-900 border border-slate-800 rounded-xl p-1">
                <button
                  onClick={() => setPestana('ranking')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                    pestana === 'ranking' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Trophy className="w-4 h-4" /> Ranking actual ({datos.length})
                </button>
                <button
                  onClick={() => setPestana('muro')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                    pestana === 'muro' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <History className="w-4 h-4" /> Muro de mejoras ({historico.eventos?.length || 0})
                </button>
              </div>

              {pestana === 'ranking' && (
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Filtrar concejo..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 focus:outline-none text-sm"
                  />
                </div>
              )}
            </div>

            {pestana === 'ranking' ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="p-4">#</th>
                      <th className="p-4">Concejo</th>
                      <th className="p-4">Nota</th>
                      <th className="p-4 hidden md:table-cell">Correo</th>
                      <th className="p-4 hidden md:table-cell">Privacidad</th>
                      <th className="p-4 hidden md:table-cell">Sede Elec.</th>
                      <th className="p-4 hidden lg:table-cell">Accesibilidad</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filtrados.map((ayto, idx) => (
                      <tr
                        key={ayto.dominio}
                        onClick={() => setSeleccionado(ayto)}
                        className="hover:bg-slate-800/50 cursor-pointer transition"
                      >
                        <td className="p-4 font-medium text-slate-500">{idx + 1}</td>
                        <td className="p-4">
                          <div className="font-semibold text-white">{ayto.municipio}</div>
                          <div className="text-xs text-slate-400">{ayto.dominio_real || ayto.dominio}</div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <span className={`font-bold text-base ${colorNota(ayto.score)}`}>{ayto.score}/100</span>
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
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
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
                      Cada domingo el robot compara la nueva auditoría con la semana anterior. En cuanto un concejo active una cabecera, elimine un rastreador o mejore su puntuación, aparecerá aquí automáticamente.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <DetalleForense
            ayto={seleccionado}
            registroHistorico={historico.concejos?.[seleccionado.dominio]}
            onPDF={() => descargarPDF(seleccionado)}
          />
        )}

        <footer className="border-t border-slate-800 pt-6 pb-4 text-xs text-slate-400 flex flex-col sm:flex-row justify-between gap-3">
          <p>
            Auditoría automatizada basada exclusivamente en información pública (OSINT), sin intrusión ni pruebas agresivas. Esta web no utiliza cookies ni rastreadores de terceros.
          </p>
          <p className="shrink-0">
            ¿Representas a un concejo y ya has corregido un hallazgo?{' '}
            <a href="mailto: "redireccion-gmail.outer058@passinbox.com" className="text-emerald-400 hover:underline">
              Solicitar revisión
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
}

function DetalleForense({ ayto, registroHistorico, onPDF }) {
  const [abrirTodos, setAbrirTodos] = useState(false);
  const hallazgos = useMemo(() => generarHallazgos(ayto), [ayto]);

  const porPanel = (clave) => hallazgos.filter((h) => h.panel === clave);

  const urlWebReal = ayto.url_real || (ayto.web?.url_final?.startsWith('http') ? ayto.web.url_final : `https://${ayto.dominio}`);
  const domReal = ayto.dominio_real || ayto.dominio;

  const estadoCodSSL = !ayto.ssl.valido || (ayto.web.librerias || []).some((l) => l.estado === 'critico')
    ? 'critico'
    : ayto.ssl.estado !== 'ok' || (ayto.web.librerias || []).some((l) => l.estado === 'mejorable')
      ? 'mejorable'
      : 'ok';

  const cabSedeActivas = ayto.sede?.web?.cabeceras
    ? Object.values(ayto.sede.web.cabeceras).filter(Boolean).length
    : null;

  const paneles = [
    {
      clave: 'correo',
      titulo: '1. Seguridad del Correo (SPF y DMARC)',
      icono: Mail,
      estado: ayto.dns.estado,
      resumen: `SPF: ${ayto.dns.spf ? 'Presente' : 'Ausente'} · DMARC: ${ayto.dns.politica_dmarc || (ayto.dns.dmarc ? 'Presente' : 'Ausente')}`
    },
    {
      clave: 'privacidad',
      titulo: '2. Cookies, Sesiones y Trackers (Portada)',
      icono: Cookie,
      estado: ayto.web.estado_privacidad,
      resumen: `${ayto.web.trackers?.length || 0} trackers previos · ${ayto.web.cookies_previas?.length || 0} cookies iniciales`
    },
    {
      clave: 'cabeceras',
      titulo: '3. Cabeceras de Seguridad HTTP (Portada)',
      icono: ShieldAlert,
      estado: ayto.web.estado_cabeceras,
      resumen: `${Object.values(ayto.web.cabeceras || {}).filter(Boolean).length}/4 cabeceras defensivas activas`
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
        : 'Sede no localizada automáticamente'
    },
    {
      clave: 'pagespeed',
      titulo: '5. Accesibilidad y Rendimiento (Google Lighthouse)',
      icono: Gauge,
      estado: ayto.pagespeed?.estado || 'sin_datos',
      resumen: ayto.pagespeed?.accesibilidad != null
        ? `Accesibilidad: ${ayto.pagespeed.accesibilidad}/100 · Rendimiento móvil: ${ayto.pagespeed.rendimiento}/100`
        : 'Sin datos de Google PageSpeed en esta captura (no penaliza la nota)'
    },
    {
      clave: 'codigo_ssl',
      titulo: '6. Certificado HTTPS y Librerías Frontend',
      icono: Lock,
      estado: estadoCodSSL,
      resumen: ayto.ssl.redireccion_sin_certificado
        ? `SSL: Web real válida (${ayto.ssl.dias_restantes} días) · Redirección sin certificado · Librerías: ${ayto.web.librerias?.length || 0}`
        : `SSL: ${ayto.ssl.valido ? `${ayto.ssl.dias_restantes} días` : 'Error'} · Librerías detectadas: ${ayto.web.librerias?.length || 0}`
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <div>
          <h2 className="text-2xl font-bold">{ayto.municipio}</h2>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400 mt-1">
            <a
              href={urlWebReal}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 hover:underline font-medium"
            >
              {domReal}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {domReal !== ayto.dominio && (
              <span className="text-xs text-slate-500">(vía {ayto.dominio})</span>
            )}
            <span>· Captura del {ayto.fecha}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-slate-400">Puntuación Global</div>
            <div className="flex items-center justify-end gap-2">
              <div className={`text-3xl font-bold ${colorNota(ayto.score)}`}>{ayto.score}/100</div>
              <BadgeDelta delta={ayto.delta} />
            </div>
          </div>
          <button
            onClick={() => setAbrirTodos((v) => !v)}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium transition cursor-pointer"
          >
            {abrirTodos ? 'Plegar detalles' : 'Desplegar todo'}
          </button>
          <button
            onClick={onPDF}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-medium transition cursor-pointer"
          >
            <FileDown className="w-4 h-4" /> Descargar PDF Oficial
          </button>
        </div>
      </div>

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
                    No se obtuvieron datos en este escaneo (por ejemplo, límite temporal de la API gratuita de Google PageSpeed).
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function FichaForense({ hallazgo, dominio, forzarAbierto }) {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    setAbierto(forzarAbierto);
  }, [forzarAbierto]);

  const sev = estiloSeveridad[hallazgo.severidad] || estiloSeveridad.baja;

  return (
    <div className="bg-slate-900/40">
      <button
        onClick={() => setAbierto((v) => !v)}
        className="w-full text-left px-6 py-4 hover:bg-slate-800/40 transition cursor-pointer grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
      >
        <div className="lg:col-span-1">
          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${sev.clase}`}>
            {sev.label}
          </span>
        </div>

        <div className="lg:col-span-6">
          <div className="font-semibold text-sm text-slate-100">{hallazgo.titulo}</div>
          <div className="text-xs text-slate-400 mt-0.5">{hallazgo.subtituloNorma}</div>
        </div>

        <div className="lg:col-span-3 text-xs text-slate-400 truncate">
          {dominio}
        </div>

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

            <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-400">6. Cómo se arregla</h4>
              <p className="text-slate-100 font-medium">{hallazgo.comoSeArregla}</p>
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
