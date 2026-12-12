import { jsPDF } from 'jspdf';

export const colorNota = (score) => {
  if (score >= 75) return 'text-emerald-400';
  if (score >= 45) return 'text-amber-400';
  return 'text-rose-400';
};

export const fillMapa = (score, activo) => {
  if (score == null) return activo ? '#475569' : '#1e293b';
  if (score >= 75) return activo ? '#34d399' : '#10b981';
  if (score >= 45) return activo ? '#fbbf24' : '#f59e0b';
  return activo ? '#fb7185' : '#f43f5e';
};

export const badgeEstado = (estado) => {
  if (estado === 'ok') return { texto: 'Óptimo', clase: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' };
  if (estado === 'mejorable') return { texto: 'Mejorable', clase: 'bg-amber-500/15 text-amber-400 border-amber-500/30' };
  if (estado === 'sin_datos') return { texto: 'Sin datos', clase: 'bg-slate-500/15 text-slate-300 border-slate-500/30' };
  return { texto: 'Crítico', clase: 'bg-rose-500/15 text-rose-400 border-rose-500/30' };
};

export const estiloSeveridad = {
  alta: { label: 'Alta', clase: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
  media: { label: 'Media', clase: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  baja: { label: 'Baja', clase: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  info: { label: 'Avanzado', clase: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  ok: { label: 'Correcto', clase: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
};

export const normalizarNombre = (txt = '') =>
  txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Devuelve un bloque de configuración exacto para copiar y pegar según el servidor web detectado.
 */
function snippetCabecera(key, servidorTipo) {
  const valores = {
    hsts: ['Strict-Transport-Security', 'max-age=31536000; includeSubDomains'],
    csp: ['Content-Security-Policy', "default-src 'self'; upgrade-insecure-requests"],
    x_frame: ['X-Frame-Options', 'SAMEORIGIN'],
    x_content_type: ['X-Content-Type-Options', 'nosniff'],
  };
  const [nombre, valor] = valores[key] || [];
  if (!nombre) return null;

  if (servidorTipo === 'Nginx') {
    return `# En el bloque server {} de Nginx:\nadd_header ${nombre} "${valor}" always;`;
  }
  if (servidorTipo === 'Apache') {
    return `# En .htaccess o VirtualHost de Apache (mod_headers):\nHeader always set ${nombre} "${valor}"`;
  }
  if (servidorTipo === 'IIS') {
    return `<!-- En web.config (system.webServer > httpProtocol > customHeaders) -->\n<add name="${nombre}" value="${valor}" />`;
  }
  if (servidorTipo === 'Cloudflare') {
    return `# En Cloudflare -> Rules -> Transform Rules -> Modify Response Header:\nEstablecer cabecera "${nombre}" con valor "${valor}"`;
  }
  return `# Ejemplo para Nginx:\nadd_header ${nombre} "${valor}" always;\n\n# Ejemplo para Apache:\nHeader always set ${nombre} "${valor}"`;
}

function snippetTlsModerno(servidorTipo) {
  if (servidorTipo === 'Nginx') {
    return '# En el bloque server {} de Nginx:\nssl_protocols TLSv1.2 TLSv1.3;';
  }
  if (servidorTipo === 'Apache') {
    return '# En ssl.conf o VirtualHost de Apache:\nSSLProtocol all -SSLv3 -TLSv1 -TLSv1.1';
  }
  if (servidorTipo === 'IIS') {
    return '# En Windows Server / IIS (Registro SCHANNEL o herramienta IIS Crypto):\nDeshabilitar TLS 1.0 y TLS 1.1 en Server y dejar activos TLS 1.2 y TLS 1.3.';
  }
  if (servidorTipo === 'Cloudflare') {
    return '# En Cloudflare -> SSL/TLS -> Edge Certificates:\nMinimum TLS Version: seleccionar "TLS 1.2".';
  }
  return '# Nginx:\nssl_protocols TLSv1.2 TLSv1.3;\n\n# Apache:\nSSLProtocol all -SSLv3 -TLSv1 -TLSv1.1';
}

function snippetOcultarVersion(servidorTipo) {
  if (servidorTipo === 'Nginx') {
    return '# En nginx.conf (bloque http {}):\nserver_tokens off;\n# Si usas PHP-FPM, en php.ini:\nexpose_php = Off';
  }
  if (servidorTipo === 'Apache') {
    return '# En apache2.conf / httpd.conf:\nServerTokens Prod\nServerSignature Off\nHeader always unset X-Powered-By';
  }
  if (servidorTipo === 'IIS') {
    return '<!-- En web.config -->\n<httpProtocol>\n  <customHeaders><remove name="X-Powered-By" /></customHeaders>\n</httpProtocol>';
  }
  return '# Nginx: server_tokens off;\n# Apache: ServerTokens Prod y ServerSignature Off\n# PHP (php.ini): expose_php = Off';
}

export function generarHallazgos(ayto) {
  const dom = ayto.dominio;
  const domReal = ayto.dominio_real || dom;
  const fecha = ayto.fecha;
  const web = ayto.web || {};
  const dns = ayto.dns || {};
  const domDns = dns.dominio_auditado || domReal;
  const ssl = ayto.ssl || {};
  const sede = ayto.sede || {};
  const ps = ayto.pagespeed || {};
  const accLegal = ayto.accesibilidad_legal || null;
  const secTxt = ayto.security_txt || null;
  const tec = web.tecnologia || {};
  const servidorTipo = tec.servidor_tipo || 'Genérico';
  const pruebaCookies = web.prueba_cookies || null;
  const cab = web.cabeceras || {};
  const cabRaw = web.cabeceras_raw || {};
  const setCookies = web.set_cookies_raw || [];

  const lista = [];

  // ================= 1. CORREO Y DNS (SPF, DMARC, DNSSEC) =================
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

  if (dns.spf && (dns.politica_spf === '+all' || dns.politica_spf === '?all')) {
    const esAbierto = dns.politica_spf === '+all';
    lista.push({
      id: esAbierto ? 'spf_abierto' : 'spf_neutro',
      panel: 'correo',
      dominioMostrado: domDns,
      severidad: esAbierto ? 'alta' : 'media',
      titulo: esAbierto
        ? 'El registro SPF usa "+all" y autoriza a cualquier servidor de Internet'
        : 'El registro SPF usa "?all" (política neutra que no bloquea suplantaciones)',
      subtituloNorma: 'RFC 7208 / ENS · configuración insegura de SPF',
      queEs: esAbierto
        ? `El dominio ${domDns} publica un SPF terminado en "+all", lo que anula por completo la protección al declarar válidos a todos los servidores del mundo.`
        : `El dominio ${domDns} publica un SPF terminado en "?all", que instruye a los servidores receptores a no penalizar envíos no autorizados.`,
      porQueImporta: 'Permite que terceros envíen correos falsos suplantando la identidad del ayuntamiento superando la comprobación SPF.',
      laNorma: 'Estándar RFC 7208 (SPF) y recomendaciones CCN-CERT del Esquema Nacional de Seguridad.',
      pruebaTitulo: `Calificador "${dns.politica_spf}" detectado en el registro SPF de ${domDns}`,
      pruebaContexto: `Consulta DNS TXT sobre ${domDns} el ${fecha}.`,
      capturaLiteral: `TXT ${domDns} -> ${dns.spf}`,
      compruebaloTu: `Ejecuta "dig +short TXT ${domDns}" y revisa el cierre del registro "v=spf1".`,
      comoSeArregla: 'Sustituir el cierre actual por "-all" (estricto) o "~all" (transición) listando únicamente los servidores de correo autorizados.',
      asiQuedaBien: 'Solo las IPs y plataformas declaradas en el SPF podrán enviar correos legítimos en nombre del concejo.',
      dondeSeToca: `En la zona DNS del dominio ${domDns}.`,
      esfuerzoPrioridad: esAbierto ? 'Prioridad crítica · Esfuerzo mínimo (cambiar un carácter en el DNS).' : 'Prioridad media · Esfuerzo bajo.',
      loQueNoDice: 'No inspecciona firmas DKIM internas ni el correo entrante.'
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

  if (typeof dns.dnssec === 'boolean') {
    lista.push({
      id: dns.dnssec ? 'dnssec_ok' : 'dnssec_info',
      panel: 'correo',
      dominioMostrado: domDns,
      severidad: dns.dnssec ? 'ok' : 'info',
      titulo: dns.dnssec
        ? 'El dominio firma sus respuestas DNS con DNSSEC'
        : 'DNSSEC no activado (mejora avanzada de seguridad DNS)',
      subtituloNorma: 'RFC 4033 · integridad criptográfica del DNS (no penaliza la nota)',
      queEs: dns.dnssec
        ? `El dominio ${domDns} publica registro DS (Delegation Signer), garantizando criptográficamente que nadie manipula la resolución de su nombre.`
        : `El dominio ${domDns} no tiene activada la firma criptográfica DNSSEC en su registrador / gestor DNS.`,
      porQueImporta: 'DNSSEC evita ataques de envenenamiento de caché DNS que podrían desviar al vecino hacia una copia falsa de la web municipal incluso escribiendo bien la dirección.',
      laNorma: 'Estándares IETF RFC 4033-4035 y recomendaciones de madurez avanzada del ENS.',
      pruebaTitulo: dns.dnssec ? `Registro DS presente en ${domDns}` : `Sin registro DS publicado en ${domDns}`,
      pruebaContexto: `Consulta DNS tipo DS sobre ${domDns} el ${fecha}.`,
      capturaLiteral: dns.dnssec ? `DS ${domDns} -> ACTIVO` : `DS ${domDns} -> (sin firma DNSSEC)`,
      compruebaloTu: `Ejecuta "dig +short DS ${domDns}" o compruébalo en dnsviz.net.`,
      comoSeArregla: dns.dnssec
        ? 'Mantener la rotación automática de claves DNSSEC en el proveedor DNS.'
        : 'Activar DNSSEC con un clic en el proveedor de DNS y publicar el registro DS en el registrador del dominio.',
      asiQuedaBien: 'Las respuestas DNS del concejo quedan verificadas criptográficamente de extremo a extremo.',
      dondeSeToca: `Panel DNS y registrador de ${domDns}.`,
      esfuerzoPrioridad: dns.dnssec ? 'Sin acción requerida.' : 'Prioridad informativa (nivel avanzado) · No resta puntos en el ranking.',
      loQueNoDice: 'Comprueba la presencia del registro DS en el dominio principal; no audita la cadena completa de caducidad de firmas RRSIG.'
    });
  }

  // ================= 2. PRIVACIDAD, TRACKERS Y BOTÓN RECHAZAR (PORTADA) =================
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
      loQueNoDice: 'Analiza los rastreadores de nuestra lista pública conocida en la portada.'
    });
  }

  // Nueva prueba v2.0: Botón "Rechazar cookies"
  if (pruebaCookies) {
    if (pruebaCookies.respeta_rechazo === false) {
      lista.push({
        id: 'banner_ignora_rechazo',
        panel: 'privacidad',
        dominioMostrado: domReal,
        severidad: 'alta',
        titulo: `El banner de cookies ignora el rechazo ("${pruebaCookies.texto_boton_rechazar}")`,
        subtituloNorma: 'Guía de Cookies AEPD / RGPD · el rechazo debe ser efectivo',
        queEs: `La web muestra un botón "${pruebaCookies.texto_boton_rechazar}", pero tras pulsarlo y recargar la portada se siguen enviando peticiones a ${(pruebaCookies.trackers_tras_rechazar || []).length} rastreador(es) de terceros.`,
        porQueImporta: 'Engaña al ciudadano haciéndole creer que ha desactivado el seguimiento cuando sus datos siguen saliendo hacia terceros.',
        laNorma: 'Artículo 22.2 LSSI-CE, artículo 7 RGPD y Guía sobre el uso de las cookies de la AEPD.',
        pruebaTitulo: `Tras pulsar "${pruebaCookies.texto_boton_rechazar}" y recargar, persistieron ${(pruebaCookies.trackers_tras_rechazar || []).length} trackers`,
        pruebaContexto: `Prueba interactiva automatizada con Playwright sobre ${domReal} el ${fecha}.`,
        capturaLiteral: (pruebaCookies.trackers_tras_rechazar || []).map((t) => `[${t.empresa}] ${t.nombre} -> ${t.url}`).join('\n'),
        compruebaloTu: `Entra en ${domReal} en incógnito, pulsa "${pruebaCookies.texto_boton_rechazar}", abre F12 -> Red (Network), recarga y comprueba que siguen cargándose scripts de analítica o publicidad.`,
        comoSeArregla: 'Vincular correctamente el gestor de consentimiento (CMP) con los scripts externos para que, cuando la cookie de consentimiento sea negativa, no se inyecten en el DOM.',
        asiQuedaBien: 'Tras rechazar y recargar la página no se dispara ninguna petición hacia dominios de rastreo.',
        dondeSeToca: `Plugin/gestor de cookies (CMP) y plantillas de ${domReal}.`,
        esfuerzoPrioridad: 'Prioridad alta (incumplimiento directo de la guía AEPD) · Esfuerzo bajo-medio.',
        loQueNoDice: 'Solo pulsa el botón visible en la primera capa del banner y realiza una recarga de portada.'
      });
    } else if (pruebaCookies.banner_detectado && !pruebaCookies.tiene_boton_rechazar) {
      lista.push({
        id: 'banner_sin_rechazar',
        panel: 'privacidad',
        dominioMostrado: domReal,
        severidad: 'media',
        titulo: 'El aviso de cookies no muestra botón visible de "Rechazar" en primera capa',
        subtituloNorma: 'Guía de Cookies AEPD (2024) · rechazar debe ser tan fácil como aceptar',
        queEs: `Se detectó un aviso de cookies con botón de aceptación en ${domReal}, pero no un botón equivalente de "Rechazar" o "Solo necesarias" en la primera capa.`,
        porQueImporta: 'Obligar al vecino a entrar en submenús de configuración para rechazar cookies es un patrón oscuro prohibido por la Agencia Española de Protección de Datos.',
        laNorma: 'Guía sobre el uso de las cookies de la AEPD (actualización 2023/2024: botón de rechazo al mismo nivel que aceptar).',
        pruebaTitulo: `Banner detectado en ${domReal} sin botón de rechazo directo en primera capa`,
        pruebaContexto: `Inspección de botones visibles con Playwright el ${fecha}.`,
        capturaLiteral: `Banner detectado: Sí\nBotón "Rechazar / Solo necesarias" visible en 1ª capa: No`,
        compruebaloTu: `Abre ${domReal} en modo incógnito y mira si en el primer cartel aparece un botón claro de "Rechazar" al mismo nivel visual que "Aceptar".`,
        comoSeArregla: 'Activar la opción "Mostrar botón de rechazar en primera capa" en el plugin o plantilla del banner de cookies.',
        asiQuedaBien: 'El ciudadano puede aceptar o rechazar en un solo clic y con el mismo tamaño/visibilidad.',
        dondeSeToca: `Configuración del banner de cookies de ${domReal}.`,
        esfuerzoPrioridad: 'Prioridad media · Esfuerzo bajo (ajuste del gestor de cookies).',
        loQueNoDice: 'Si el botón de rechazo está dentro de un <iframe> externo muy aislado o usa un texto poco habitual (ej. solo una "X"), el detector podría no reconocerlo.'
      });
    } else if (pruebaCookies.respeta_rechazo === true) {
      lista.push({
        id: 'banner_rechazo_ok',
        panel: 'privacidad',
        dominioMostrado: domReal,
        severidad: 'ok',
        titulo: `El botón de rechazo ("${pruebaCookies.texto_boton_rechazar}") bloquea correctamente el rastreo`,
        subtituloNorma: 'Guía de Cookies AEPD · prueba interactiva superada',
        queEs: `Al pulsar "${pruebaCookies.texto_boton_rechazar}" y recargar la portada, la web respetó la decisión y no disparó ningún rastreador de terceros.`,
        porQueImporta: 'Demuestra que el banner no es decorativo y que el ciudadano tiene control real sobre su privacidad.',
        laNorma: 'Art. 22.2 LSSI-CE y Guía de Cookies AEPD.',
        pruebaTitulo: `0 rastreadores tras pulsar "${pruebaCookies.texto_boton_rechazar}" y recargar`,
        pruebaContexto: `Prueba interactiva Playwright el ${fecha}.`,
        capturaLiteral: `Botón pulsado: "${pruebaCookies.texto_boton_rechazar}"\nRastreadores tras recarga: 0`,
        compruebaloTu: `Abre ${domReal} en incógnito, rechaza cookies y recarga con F12 -> Red abierto.`,
        comoSeArregla: 'No requiere intervención.',
        asiQuedaBien: 'Cumple con el rechazo efectivo en primera capa.',
        dondeSeToca: 'No requiere intervención.',
        esfuerzoPrioridad: 'Sin acción requerida.',
        loQueNoDice: 'Comprueba la portada tras recargar; páginas internas con mapas o vídeos embebidos deben mantener el mismo bloqueo.'
      });
    }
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

  if (lista.filter((x) => x.panel === 'privacidad' && x.severidad !== 'ok').length === 0 && !lista.some((x) => x.id === 'banner_rechazo_ok')) {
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

  // ================= 3. CABECERAS DE SEGURIDAD HTTP Y FUGAS DE VERSIÓN =================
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
      comoSeArregla: `Añadir la cabecera Strict-Transport-Security en el servidor (${servidorTipo}).`,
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
      comoSeArregla: `Definir una política CSP en ${servidorTipo} (empezando con "Content-Security-Policy-Report-Only" para probar que no rompe nada y luego pasar a modo bloqueo).`,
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
      comoSeArregla: `Añadir X-Frame-Options: SAMEORIGIN en ${servidorTipo} (o "frame-ancestors 'self'" dentro de CSP).`,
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
      comoSeArregla: `Añadir la cabecera X-Content-Type-Options: nosniff en ${servidorTipo}.`,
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
      capturaLiteral: `Buscado: ${h.rawKey} -> AUSENTE\n\nCabeceras sí recibidas:\n${presentesTxt}`,
      compruebaloTu: `Ejecuta "curl -sI https://${domReal} | grep -i ${h.rawKey}" o abre F12 -> Red -> documento principal -> Cabeceras de respuesta.`,
      comoSeArregla: h.comoSeArregla,
      snippetServidor: snippetCabecera(h.key, servidorTipo),
      servidorEtiqueta: servidorTipo,
      asiQuedaBien: h.asiQuedaBien,
      dondeSeToca: `Servidor web (${servidorTipo}), proxy inverso o WAF de ${domReal}.`,
      esfuerzoPrioridad: `Prioridad ${h.severidad} · Esfuerzo bajo (configuración de servidor, salvo CSP que requiere pruebas).`,
      loQueNoDice: 'Solo revisa la respuesta de la portada; subdominios o aplicaciones internas podrían enviar cabeceras distintas.'
    });
  });

  // Nueva comprobación v2.0: Fuga de versiones exactas en cabeceras HTTP
  if ((tec.fugas_version || []).length > 0) {
    lista.push({
      id: 'fuga_version_servidor',
      panel: 'cabeceras',
      dominioMostrado: domReal,
      severidad: 'baja',
      titulo: `El servidor expone versiones exactas de software en sus cabeceras (${tec.fugas_version.length})`,
      subtituloNorma: 'OWASP / ENS · endurecimiento (minimizar fuga de información)',
      queEs: `La respuesta HTTP del portal incluye cabeceras que anuncian públicamente la versión del servidor o lenguaje (${tec.fugas_version.join(' · ')}).`,
      porQueImporta: 'No es una vulnerabilidad por sí sola, pero facilita a escáneres automáticos buscar exploits dirigidos contra esa versión concreta si queda algún parche pendiente.',
      laNorma: 'Guías OWASP Hardening y medidas de configuración segura del Esquema Nacional de Seguridad.',
      pruebaTitulo: `Cabeceras con versión expuesta en ${domReal}`,
      pruebaContexto: `Respuesta HTTP capturada el ${fecha}.`,
      capturaLiteral: tec.fugas_version.join('\n'),
      compruebaloTu: `Ejecuta "curl -sI https://${domReal} | grep -iE 'server|x-powered-by|liferay'".`,
      comoSeArregla: `Ocultar los tokens de versión y eliminar X-Powered-By en la configuración de ${servidorTipo}.`,
      snippetServidor: snippetOcultarVersion(servidorTipo),
      servidorEtiqueta: servidorTipo,
      asiQuedaBien: 'El servidor responde sin revelar números exactos de versión de Apache, Nginx, PHP o Liferay.',
      dondeSeToca: `Configuración global del servidor web (${servidorTipo}) o php.ini.`,
      esfuerzoPrioridad: 'Prioridad baja · Esfuerzo mínimo (2 líneas de configuración).',
      loQueNoDice: 'Ocultar la cabecera no sustituye mantener el servidor actualizado con sus parches de seguridad.'
    });
  }

  if (faltanCab.length === 0 && web.accesible !== false && (tec.fugas_version || []).length === 0) {
    lista.push({
      id: 'cabeceras_ok',
      panel: 'cabeceras',
      dominioMostrado: domReal,
      severidad: 'ok',
      titulo: 'Las 4 cabeceras defensivas principales están presentes y sin fugas de versión',
      subtituloNorma: 'OWASP Secure Headers · buena práctica cumplida',
      queEs: 'El servidor envía HSTS, CSP, X-Frame-Options y X-Content-Type-Options sin exponer versiones exactas de software.',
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
      loQueNoDice: 'Comprueba la presencia de la cabecera CSP, pero no audita si su política interna es laxa.'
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
        : `URL: ${sedeUrl}\nPlataforma: ${sede.plataforma || 'N/D'}\nEmisor SSL: ${sede.ssl.emisor || 'N/D'}\nTLS: ${sede.ssl.tls_version || 'HTTPS'}\nCaduca: ${sede.ssl.caduca || 'N/D'} (${sede.ssl.dias_restantes} días)`,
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

  // ================= 5. ACCESIBILIDAD (LIGHTHOUSE + DECLARACIÓN RD 1112/2018) =================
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

  // Nueva prueba v2.0: Declaración de Accesibilidad (RD 1112/2018)
  if (accLegal) {
    if (!accLegal.encontrada) {
      lista.push({
        id: 'declaracion_acc_ausente',
        panel: 'pagespeed',
        dominioMostrado: domReal,
        severidad: 'media',
        titulo: 'No se localizó enlace visible a la Declaración de Accesibilidad',
        subtituloNorma: 'Real Decreto 1112/2018 (art. 15) · obligatorio en toda web pública',
        queEs: `Al rastrear los enlaces de la portada de ${domReal} no apareció ninguno etiquetado como "Accesibilidad" o "Declaración de accesibilidad".`,
        porQueImporta: 'La declaración informa al ciudadano del grado de cumplimiento y ofrece un canal obligatorio para presentar quejas o solicitar información en formato accesible.',
        laNorma: 'Artículo 15 del Real Decreto 1112/2018 (Directiva UE 2016/2102).',
        pruebaTitulo: `Sin enlace de accesibilidad localizado en la portada de ${domReal}`,
        pruebaContexto: `Rastreo de enlaces del DOM de ${domReal} el ${fecha}.`,
        capturaLiteral: `Buscado en <a> de portada: "accesibilidad" / "declaracion de accesibilidad" -> No encontrado`,
        compruebaloTu: `Baja al pie de página de https://${domReal} y comprueba si existe un enlace visible llamado "Accesibilidad".`,
        comoSeArregla: 'Publicar la Declaración de Accesibilidad usando la plantilla oficial del Observatorio de Accesibilidad Web (OAW) y enlazarla de forma permanente en el pie de página.',
        asiQuedaBien: 'Enlace visible en todas las páginas hacia la declaración oficial revisada anualmente.',
        dondeSeToca: `Pie de página y gestor de contenidos de ${domReal}.`,
        esfuerzoPrioridad: 'Prioridad media (requisito legal formal) · Esfuerzo bajo.',
        loQueNoDice: 'Si el enlace estuviera escondido dentro de un submenú desplegable sin cargar en el DOM inicial, podría no haberse capturado.'
      });
    } else if (!accLegal.http_ok) {
      lista.push({
        id: 'declaracion_acc_rota',
        panel: 'pagespeed',
        dominioMostrado: domReal,
        severidad: 'alta',
        titulo: `El enlace a la Declaración de Accesibilidad está roto (HTTP ${accLegal.http_status || 'Error'})`,
        subtituloNorma: 'Real Decreto 1112/2018 (art. 15) · página no accesible',
        queEs: `La portada enlaza a ${accLegal.url}, pero al abrirla el servidor devuelve error en lugar de mostrar la declaración.`,
        porQueImporta: 'Impide a cualquier ciudadano consultar el estado de accesibilidad o ejercer su derecho de reclamación.',
        laNorma: 'Artículo 15 del Real Decreto 1112/2018.',
        pruebaTitulo: `Error HTTP ${accLegal.http_status || 'de conexión'} en ${accLegal.url}`,
        pruebaContexto: `Petición GET verificada el ${fecha}.`,
        capturaLiteral: `URL: ${accLegal.url}\nEstado: ${accLegal.http_status || accLegal.error || 'Error'}`,
        compruebaloTu: `Abre ${accLegal.url} en tu navegador y comprueba que devuelve un error.`,
        comoSeArregla: 'Restaurar la página de Declaración de Accesibilidad o corregir la ruta del enlace en el pie de página.',
        asiQuedaBien: 'El enlace responde 200 OK con el documento oficial actualizado.',
        dondeSeToca: `Enlace del pie de página de ${domReal}.`,
        esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo.',
        loQueNoDice: 'Solo verifica la disponibilidad de la página en el momento de la captura.'
      });
    } else {
      const anioActual = new Date().getFullYear();
      const desactualizada = accLegal.anio_revision && accLegal.anio_revision < anioActual - 1;
      lista.push({
        id: desactualizada ? 'declaracion_acc_antigua' : 'declaracion_acc_ok',
        panel: 'pagespeed',
        dominioMostrado: domReal,
        severidad: desactualizada ? 'baja' : 'ok',
        titulo: desactualizada
          ? `Declaración de Accesibilidad publicada, pero su última fecha visible es ${accLegal.anio_revision}`
          : `Declaración de Accesibilidad publicada y accesible${accLegal.anio_revision ? ` (${accLegal.anio_revision})` : ''}`,
        subtituloNorma: 'Real Decreto 1112/2018 · revisión anual obligatoria',
        queEs: `La portada enlaza correctamente a ${accLegal.url} (HTTP 200).${accLegal.anio_revision ? ` El año de revisión más reciente detectado en el texto es ${accLegal.anio_revision}.` : ''}`,
        porQueImporta: 'El RD 1112/2018 exige revisar y actualizar la Declaración de Accesibilidad al menos una vez al año.',
        laNorma: 'Artículo 15 y 16 del Real Decreto 1112/2018.',
        pruebaTitulo: `HTTP 200 OK en ${accLegal.url}${accLegal.anio_revision ? ` · Año detectado: ${accLegal.anio_revision}` : ''}`,
        pruebaContexto: `Verificación automática del enlace de accesibilidad el ${fecha}.`,
        capturaLiteral: `URL: ${accLegal.url}\nHTTP Status: 200 OK\nÚltimo año detectado en el texto: ${accLegal.anio_revision || 'No especificado'}`,
        compruebaloTu: `Abre ${accLegal.url} y revisa el apartado "Preparación de la presente declaración de accesibilidad".`,
        comoSeArregla: desactualizada
          ? 'Realizar la revisión anual periódica y actualizar la fecha y resultados en la página de accesibilidad.'
          : 'Mantener la revisión anual obligatoria.',
        asiQuedaBien: 'Declaración accesible en un clic y revisada en el año en curso.',
        dondeSeToca: `Página de accesibilidad de ${domReal}.`,
        esfuerzoPrioridad: desactualizada ? 'Prioridad baja · Esfuerzo bajo.' : 'Sin acción requerida.',
        loQueNoDice: 'Extrae el año más reciente citado en la página; no valida jurídicamente si el contenido sigue la plantilla completa del OAW.'
      });
    }
  }

  // ================= 6. SSL, TLS OBSOLETOS, LIBRERÍAS Y SECURITY.TXT =================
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

  // Nueva prueba v2.0: Protocolos TLS obsoletos (TLS 1.0 / 1.1)
  if ((ssl.tls_obsoletos || []).length > 0) {
    const listaObs = ssl.tls_obsoletos.join(' y ');
    lista.push({
      id: 'tls_obsoleto_activo',
      panel: 'codigo_ssl',
      dominioMostrado: ssl.host_final || domReal,
      severidad: 'media',
      titulo: `El servidor aún acepta protocolos de cifrado obsoletos (${listaObs})`,
      subtituloNorma: 'Esquema Nacional de Seguridad (CCN-STIC-807) · solo TLS 1.2 y 1.3',
      queEs: `Aunque el navegador moderno conecta por ${ssl.tls_version || 'TLS 1.2+'}, el servidor de ${ssl.host_final || domReal} sigue permitiendo negociar conexiones mediante ${listaObs}.`,
      porQueImporta: 'TLS 1.0 y 1.1 tienen fallos criptográficos conocidos (BEAST, POODLE), fueron retirados oficialmente por el IETF (RFC 8996) y están prohibidos en las guías criptográficas del CCN-CERT.',
      laNorma: 'RFC 8996 (IETF) y guía criptográfica CCN-STIC-807 del Esquema Nacional de Seguridad.',
      pruebaTitulo: `Handshake aceptado con ${listaObs} en ${ssl.host_final || domReal}:443`,
      pruebaContexto: `Prueba pasiva de negociación TLS directa al puerto 443 el ${fecha}.`,
      capturaLiteral: `Versión preferente: ${ssl.tls_version || 'N/D'}\nProtocolos obsoletos aceptados: ${listaObs}`,
      compruebaloTu: `Ejecuta "openssl s_client -connect ${ssl.host_final || domReal}:443 -tls1" (o "-tls1_1") o analiza el dominio en ssllabs.com/ssltest.`,
      comoSeArregla: `Desactivar TLS 1.0 y TLS 1.1 en la configuración de ${servidorTipo} dejando activos únicamente TLS 1.2 y TLS 1.3.`,
      snippetServidor: snippetTlsModerno(servidorTipo),
      servidorEtiqueta: servidorTipo,
      asiQuedaBien: 'El servidor rechaza conexiones con TLS 1.0/1.1 y exige cifrado moderno TLS 1.2 o TLS 1.3.',
      dondeSeToca: `Configuración TLS del servidor (${servidorTipo}) o balanceador de ${ssl.host_final || domReal}.`,
      esfuerzoPrioridad: 'Prioridad media · Esfuerzo bajo (una línea de configuración sin afectar a ningún navegador actual).',
      loQueNoDice: 'Solo comprueba los protocolos TLS 1.0 y 1.1; no audita cada suite de cifrado individual dentro de TLS 1.2.'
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
      loQueNoDice: 'No analiza el listado completo de suites de cifrado, para lo cual sirve SSL Labs.'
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
      dondeSeToca: `Plantilla frontend o gestor de contenidos (${tec.cms || 'CMS'}) de ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad media-alta · Esfuerzo medio (requiere probar compatibilidad visual).',
      loQueNoDice: 'Detectar una librería antigua demuestra falta de mantenimiento, pero no prueba por sí solo que la web sea explotable hoy.'
    });
  });

  if (lista.filter((x) => x.panel === 'codigo_ssl').length === 0) {
    lista.push({
      id: 'codigo_ssl_ok',
      panel: 'codigo_ssl',
      dominioMostrado: domReal,
      severidad: 'ok',
      titulo: `Certificado HTTPS vigente (${ssl.dias_restantes} días${ssl.tls_version ? ` · ${ssl.tls_version}` : ''}) y sin librerías vulnerables`,
      subtituloNorma: 'Correcto según las comprobaciones aplicadas',
      queEs: `El certificado SSL emitido por ${ssl.emisor || 'CA válida'} está en vigor, no acepta protocolos obsoletos y no se hallaron versiones antiguas de jQuery o Bootstrap.`,
      porQueImporta: 'Garantiza cifrado moderno activo y reduce la superficie de ataque en el navegador del ciudadano.',
      laNorma: 'Buenas prácticas ENS / OWASP.',
      pruebaTitulo: `SSL válido (${ssl.dias_restantes} días) · ${(web.librerias || []).length} librerías revisadas`,
      pruebaContexto: `Comprobación TLS + DOM del ${fecha}.`,
      capturaLiteral: `SSL Emisor: ${ssl.emisor || 'N/D'} (quedan ${ssl.dias_restantes} días)\nTLS negociado: ${ssl.tls_version || 'HTTPS'} (sin TLS 1.0/1.1)\nLibrerías: ${(web.librerias || []).map((l) => `${l.nombre} v${l.version} [${l.estado}]`).join(', ') || 'Ninguna jQuery/Bootstrap expuesta'}`,
      compruebaloTu: `Pulsa el candado en https://${domReal} y revisa los scripts en F12 -> Fuentes.`,
      comoSeArregla: 'Mantener las actualizaciones periódicas del gestor de contenidos y certificados.',
      asiQuedaBien: 'Ya está en buen estado.',
      dondeSeToca: 'No requiere intervención.',
      esfuerzoPrioridad: 'Sin acción requerida.',
      loQueNoDice: 'Si la web empaqueta sus librerías minificadas sin número de versión en el nombre del archivo, el detector automático podría no identificar la versión.'
    });
  }

  // Nueva comprobación v2.0: /.well-known/security.txt (RFC 9116)
  if (secTxt) {
    lista.push({
      id: secTxt.presente ? 'security_txt_ok' : 'security_txt_info',
      panel: 'codigo_ssl',
      dominioMostrado: domReal,
      severidad: secTxt.presente ? 'ok' : 'info',
      titulo: secTxt.presente
        ? 'Publica archivo /.well-known/security.txt (canal de aviso de vulnerabilidades)'
        : 'Sin archivo /.well-known/security.txt (buena práctica RFC 9116)',
      subtituloNorma: 'RFC 9116 · divulgación coordinada de vulnerabilidades (no penaliza la nota)',
      queEs: secTxt.presente
        ? `El portal publica el estándar security.txt indicando un contacto oficial para reportar incidencias de ciberseguridad.`
        : `No existe el archivo de texto público /.well-known/security.txt en ${domReal}.`,
      porQueImporta: 'Si un ciudadano o investigador detecta un fallo crítico (por ejemplo, exposición de datos del padrón), este archivo le dice al instante a qué correo técnico oficial avisar con urgencia.',
      laNorma: 'Estándar IETF RFC 9116, recomendado por el CCN-CERT y el INCIBE.',
      pruebaTitulo: secTxt.presente ? `Archivo security.txt válido en ${secTxt.url}` : `No encontrado en ${secTxt.url}`,
      pruebaContexto: `Petición HTTP GET a /.well-known/security.txt el ${fecha}.`,
      capturaLiteral: secTxt.presente
        ? secTxt.extracto
        : `GET ${secTxt.url} -> 404 / No presente`,
      compruebaloTu: `Abre ${secTxt.url} en tu navegador.`,
      comoSeArregla: secTxt.presente
        ? 'Revisar la fecha "Expires" antes de que caduque.'
        : 'Subir un simple archivo de texto plano en /.well-known/security.txt con el correo de informática o del DPD.',
      snippetServidor: secTxt.presente
        ? null
        : `# Contenido de /.well-known/security.txt:\nContact: mailto:seguridad@${domReal}\nPreferred-Languages: es, ast\nExpires: 2027-12-31T23:59:00.000Z`,
      servidorEtiqueta: 'Archivo de texto',
      asiQuedaBien: 'Cualquier aviso de seguridad llega rápido a la persona adecuada sin pasar por registros lentos.',
      dondeSeToca: `Carpeta pública /.well-known/ del servidor web de ${domReal}.`,
      esfuerzoPrioridad: secTxt.presente ? 'Sin acción requerida.' : 'Prioridad informativa (nivel avanzado) · Cuesta 2 minutos y no resta puntos.',
      loQueNoDice: 'No verifica que el buzón de correo listado en Contact: sea atendido activamente.'
    });
  }

  return lista;
}

/**
 * Genera un escrito formal listo para copiar y presentar por Registro Electrónico (Ley 39/2015).
 */
export function generarTextoInstancia(ayto) {
  const hallazgos = generarHallazgos(ayto).filter((h) => h.severidad !== 'ok' && h.severidad !== 'info');
  const domReal = ayto.dominio_real || ayto.dominio;

  const listado = hallazgos.length
    ? hallazgos
        .map((h, i) => `${i + 1}. [${h.severidad.toUpperCase()}] ${h.titulo}.\n   - Evidencia pública: ${h.pruebaTitulo}.\n   - Marco de referencia: ${h.laNorma}`)
        .join('\n\n')
    : 'No se han detectado incidencias reseñables en las comprobaciones automáticas actuales.';

  return `ASUNTO: Solicitud de revisión y mejora de seguridad, privacidad y accesibilidad del portal municipal (${domReal})

EXPONE:

Que en ejercicio del derecho de participación ciudadana y al amparo de la Ley 39/2015, de 1 de octubre, del Procedimiento Administrativo Común de las Administraciones Públicas, se pone en conocimiento de este Ayuntamiento una serie de incidencias técnicas y de cumplimiento normativo detectadas mediante comprobaciones exclusivamente públicas y no intrusivas (OSINT) sobre el portal institucional (${domReal})${ayto.sede?.detectada ? ` y su Sede Electrónica (${ayto.sede.dominio})` : ''}, con fecha ${ayto.fecha}:

${listado}

SOLICITA:

Que se dé traslado de la presente comunicación al Servicio de Informática / Administración Electrónica y al Delegado de Protección de Datos del Ayuntamiento de ${ayto.municipio} para que valoren los hallazgos expuestos y procedan, en su caso, a su subsanación conforme al Esquema Nacional de Seguridad (RD 311/2022), el Reglamento General de Protección de Datos (RGPD), la LSSI-CE y el Real Decreto 1112/2018 de accesibilidad de sitios web del sector público.

En ${ayto.municipio}, a ${new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}.`;
}

export function descargarPDF(ayto) {
  const doc = new jsPDF();
  const hallazgos = generarHallazgos(ayto).filter((h) => h.severidad !== 'ok' && h.severidad !== 'info');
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
    '• Seguridad del correo institucional y DNS (registros SPF, política DMARC y DNSSEC).',
    '• Privacidad y cookies (rastreadores previos al consentimiento, banderas de sesión y prueba real del botón "Rechazar").',
    '• Cabeceras defensivas HTTP del portal (HSTS, CSP, X-Frame-Options, X-Content-Type-Options y exposición de versiones).',
    '• Sede Electrónica (localización, cifrado SSL, cabeceras HTTP y privacidad en el portal de trámites).',
    '• Accesibilidad móvil (Google Lighthouse) y Declaración de Accesibilidad obligatoria (RD 1112/2018).',
    '• Cifrado HTTPS (vigencia, redirecciones, protocolos TLS 1.0/1.1 obsoletos), librerías frontend y security.txt.'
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
}
