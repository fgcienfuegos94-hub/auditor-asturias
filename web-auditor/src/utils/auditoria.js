import { jsPDF } from 'jspdf';

export const colorNota = (score) => {
  if (score >= 75) return 'text-emerald-400';
  if (score >= 45) return 'text-amber-400';
  return 'text-rose-400';
};

export const nivelMadurez = (score) => {
  if (score >= 75) {
    return { texto: 'Consolidado', clase: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' };
  }
  if (score >= 45) {
    return { texto: 'En progreso', clase: 'bg-amber-500/15 text-amber-400 border-amber-500/30' };
  }
  return { texto: 'Apoyo prioritario', clase: 'bg-rose-500/15 text-rose-400 border-rose-500/30' };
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
  return { texto: 'Prioritario', clase: 'bg-rose-500/15 text-rose-400 border-rose-500/30' };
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
  const obligaciones = ayto.obligaciones_legales || null;
  const subdominios = ayto.subdominios_pasivos || null;
  const formsPortada = web.formularios || null;
  const formsSede = sede.web?.formularios || null;
  const tec = web.tecnologia || {};
  const servidorTipo = tec.servidor_tipo || 'Genérico';
  const pruebaCookies = web.prueba_cookies || null;
  const cab = web.cabeceras || {};
  const cabRaw = web.cabeceras_raw || {};
  const setCookies = web.set_cookies_raw || [];

  const lista = [];

  // ================= 1. CORREO Y DNS (SPF, DMARC, DNSSEC, IPv6, CAA, MTA-STS) =================
  if (!dns.spf) {
    lista.push({
      id: 'spf_ausente',
      panel: 'correo',
      codigoNorma: 'ENS · mp.s.1',
      dominioMostrado: domDns,
      severidad: 'alta',
      titulo: 'No consta registro SPF en el dominio',
      subtituloNorma: 'ENS (RD 311/2022 · mp.s.1) · protección del correo electrónico',
      queEs: `En la consulta realizada, el dominio ${domDns} no publica en su DNS qué servidores están autorizados para enviar correos electrónicos en su nombre.`,
      porQueImporta: 'Sin SPF, los servidores de correo de los ciudadanos (Gmail, Outlook) no pueden distinguir si un email enviado desde ese dominio sale del ayuntamiento o de un tercero.',
      laNorma: 'Medida mp.s.1 del Esquema Nacional de Seguridad (RD 311/2022), guías CCN-CERT y estándar RFC 7208.',
      pruebaTitulo: `No se observó registro TXT con "v=spf1" en ${domDns}`,
      pruebaContexto: `Consulta DNS tipo TXT sobre ${domDns}, realizada el ${fecha}.`,
      capturaLiteral: `TXT ${domDns} -> (sin registro v=spf1)`,
      compruebaloTu: `Abre una terminal y ejecuta "dig +short TXT ${domDns}" (en Windows: "nslookup -type=txt ${domDns}"). Comprueba que no aparece ninguna línea empezando por "v=spf1".`,
      comoSeArregla: 'Publicar un registro TXT en la zona DNS con los servidores autorizados terminado en "-all" (por ejemplo: v=spf1 include:servidor.es -all).',
      asiQuedaBien: 'Los servidores receptores solo aceptarán correos salientes de las IPs o proveedores listados explícitamente.',
      dondeSeToca: `En el panel de gestión DNS del dominio ${domDns}.`,
      esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo (unos minutos de configuración DNS, sin cambiar código web).',
      loQueNoDice: 'No prueba que se esté sufriendo suplantación hoy ni inspecciona la existencia de firmas DKIM (que requieren conocer el selector privado).'
    });
  }

  if (dns.spf && (dns.politica_spf === '+all' || dns.politica_spf === '?all')) {
    const esAbierto = dns.politica_spf === '+all';
    lista.push({
      id: esAbierto ? 'spf_abierto' : 'spf_neutro',
      panel: 'correo',
      codigoNorma: 'ENS · mp.s.1',
      dominioMostrado: domDns,
      severidad: esAbierto ? 'alta' : 'media',
      titulo: esAbierto
        ? 'El registro SPF usa "+all" y autoriza a cualquier servidor de Internet'
        : 'El registro SPF usa "?all" (política neutra que no filtra suplantaciones)',
      subtituloNorma: 'ENS (mp.s.1) / RFC 7208 · configuración permisiva de SPF',
      queEs: esAbierto
        ? `El dominio ${domDns} publica un SPF terminado en "+all", lo que anula la protección al declarar válidos a todos los servidores del mundo.`
        : `El dominio ${domDns} publica un SPF terminado en "?all", que instruye a los servidores receptores a no penalizar envíos no autorizados.`,
      porQueImporta: 'Permite que terceros envíen correos falsos suplantando la identidad del ayuntamiento superando la comprobación SPF.',
      laNorma: 'Medida mp.s.1 del ENS (RD 311/2022) y estándar RFC 7208.',
      pruebaTitulo: `Calificador "${dns.politica_spf}" observado en el registro SPF de ${domDns}`,
      pruebaContexto: `Consulta DNS TXT sobre ${domDns} el ${fecha}.`,
      capturaLiteral: `TXT ${domDns} -> ${dns.spf}`,
      compruebaloTu: `Ejecuta "dig +short TXT ${domDns}" y revisa el cierre del registro "v=spf1".`,
      comoSeArregla: 'Sustituir el cierre actual por "-all" (estricto) o "~all" (transición) listando únicamente los servidores de correo autorizados.',
      asiQuedaBien: 'Solo las IPs y plataformas declaradas en el SPF podrán enviar correos legítimos en nombre del concejo.',
      dondeSeToca: `En la zona DNS del dominio ${domDns}.`,
      esfuerzoPrioridad: esAbierto ? 'Prioridad alta · Esfuerzo mínimo (cambiar un carácter en el DNS).' : 'Prioridad media · Esfuerzo bajo.',
      loQueNoDice: 'No inspecciona firmas DKIM internas ni el correo entrante.'
    });
  }

  if (!dns.dmarc || dns.politica_dmarc === 'none') {
    const esAusente = !dns.dmarc;
    lista.push({
      id: esAusente ? 'dmarc_ausente' : 'dmarc_pasivo',
      panel: 'correo',
      codigoNorma: 'ENS · mp.s.1',
      dominioMostrado: domDns,
      severidad: esAusente ? 'alta' : 'media',
      titulo: esAusente
        ? 'No consta registro DMARC en el dominio'
        : 'DMARC está en modo pasivo (p=none) y no frena correos suplantados',
      subtituloNorma: 'ENS (RD 311/2022 · mp.s.1) · prevención de suplantación',
      queEs: esAusente
        ? `No consta en DNS el registro _dmarc.${domDns} que indica qué acción aplicar ante correos que fallen SPF/DKIM.`
        : `El dominio publica DMARC, pero con política "p=none", lo que solo monitoriza sin ordenar rechazar ni enviar a spam los correos fraudulentos.`,
      porQueImporta: 'Sin una política DMARC activa (quarantine o reject), un correo falso haciéndose pasar por el ayuntamiento puede llegar directamente a la bandeja de entrada del ciudadano.',
      laNorma: 'Medida mp.s.1 del ENS (RD 311/2022), estándar IETF RFC 7489 y guías del CCN-CERT.',
      pruebaTitulo: esAusente
        ? `Sin registro TXT en _dmarc.${domDns}`
        : `Política p=none observada en _dmarc.${domDns}`,
      pruebaContexto: `Consulta DNS tipo TXT sobre _dmarc.${domDns}, realizada el ${fecha}.`,
      capturaLiteral: dns.dmarc ? `_dmarc.${domDns} -> ${dns.dmarc}` : `TXT _dmarc.${domDns} -> NXDOMAIN / vacío`,
      compruebaloTu: `Ejecuta en terminal "dig +short TXT _dmarc.${domDns}" o compruébalo en MXToolbox (DMARC Lookup).`,
      comoSeArregla: esAusente
        ? 'Crear un registro TXT en "_dmarc" con política progresiva hasta llegar a "v=DMARC1; p=quarantine;" o "p=reject;" añadiendo un correo "rua=" para recibir informes.'
        : 'Una vez revisados los informes "rua=" para confirmar que ningún envío legítimo falla, cambiar "p=none" por "p=quarantine" o "p=reject".',
      asiQuedaBien: 'Cualquier correo suplantado que falle SPF/DKIM irá a cuarentena o será rechazado antes de llegar al ciudadano.',
      dondeSeToca: `En la zona DNS de ${domDns}.`,
      esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo-medio (requiere validar qué plataformas legítimas envían correos).',
      loQueNoDice: 'No evalúa los filtros antispam entrantes del ayuntamiento; solo mide cómo protege a terceros frente a suplantación de su dominio.'
    });
  }

  if (dns.estado === 'ok') {
    lista.push({
      id: 'correo_ok',
      panel: 'correo',
      codigoNorma: 'ENS · mp.s.1',
      dominioMostrado: domDns,
      severidad: 'ok',
      titulo: 'Correo protegido con SPF y DMARC activo',
      subtituloNorma: 'ENS (mp.s.1) · RFC 7208 y RFC 7489 verificados',
      queEs: `El dominio ${domDns} declara sus servidores autorizados (SPF) y aplica una política DMARC activa (${dns.politica_dmarc}).`,
      porQueImporta: 'Reduce drásticamente la probabilidad de que un atacante suplante al ayuntamiento mediante correos fraudulentos.',
      laNorma: 'Medida mp.s.1 del ENS, RFC 7208 (SPF) y RFC 7489 (DMARC).',
      pruebaTitulo: `SPF y DMARC (${dns.politica_dmarc}) activos en ${domDns}`,
      pruebaContexto: `Lectura DNS del ${fecha}.`,
      capturaLiteral: `SPF:   ${dns.spf}\nDMARC: ${dns.dmarc}`,
      compruebaloTu: `Ejecuta "dig +short TXT ${domDns}" y "dig +short TXT _dmarc.${domDns}".`,
      comoSeArregla: 'No requiere cambios urgentes; revisar los informes periódicos (rua) al dar de alta nuevos proveedores.',
      asiQuedaBien: 'Ya cumple con la configuración defensiva recomendada.',
      dondeSeToca: `Zona DNS de ${domDns}.`,
      esfuerzoPrioridad: 'Sin acción requerida.',
      loQueNoDice: 'No comprueba la longitud ni rotación de las claves DKIM internas ni otros subdominios no escaneados.'
    });
  }

  if (typeof dns.dnssec === 'boolean') {
    lista.push({
      id: dns.dnssec ? 'dnssec_ok' : 'dnssec_info',
      panel: 'correo',
      codigoNorma: 'ENS · mp.com.3',
      dominioMostrado: domDns,
      severidad: dns.dnssec ? 'ok' : 'info',
      titulo: dns.dnssec
        ? 'El dominio firma sus respuestas DNS con DNSSEC'
        : 'DNSSEC no activado (mejora avanzada de seguridad DNS)',
      subtituloNorma: 'ENS (mp.com.3) / RFC 4033 · integridad criptográfica del DNS (no penaliza)',
      queEs: dns.dnssec
        ? `El dominio ${domDns} publica registro DS (Delegation Signer), garantizando criptográficamente que nadie manipula la resolución de su nombre.`
        : `No consta firma criptográfica DNSSEC (registro DS) en el dominio ${domDns}.`,
      porQueImporta: 'DNSSEC evita ataques de envenenamiento de caché DNS que podrían desviar al vecino hacia una copia falsa de la web municipal.',
      laNorma: 'Medida mp.com.3 del ENS (integridad y autenticidad) y estándares IETF RFC 4033-4035.',
      pruebaTitulo: dns.dnssec ? `Registro DS presente en ${domDns}` : `Sin registro DS publicado en ${domDns}`,
      pruebaContexto: `Consulta DNS tipo DS sobre ${domDns} el ${fecha}.`,
      capturaLiteral: dns.dnssec ? `DS ${domDns} -> ACTIVO` : `DS ${domDns} -> (sin firma DNSSEC)`,
      compruebaloTu: `Ejecuta "dig +short DS ${domDns}" o compruébalo en dnsviz.net.`,
      comoSeArregla: dns.dnssec
        ? 'Mantener la rotación automática de claves DNSSEC en el proveedor DNS.'
        : 'Activar DNSSEC en el proveedor DNS y publicar el registro DS en el registrador del dominio.',
      asiQuedaBien: 'Las respuestas DNS del concejo quedan verificadas criptográficamente de extremo a extremo.',
      dondeSeToca: `Panel DNS y registrador de ${domDns}.`,
      esfuerzoPrioridad: dns.dnssec ? 'Sin acción requerida.' : 'Informativo (madurez avanzada) · No resta puntos.',
      loQueNoDice: 'Comprueba la presencia del registro DS en el dominio principal; no audita la cadena completa de caducidad RRSIG.'
    });
  }

  // Nueva ficha v3.0: Estándares DNS modernos (IPv6, CAA y MTA-STS)
  if (typeof dns.ipv6 === 'boolean' || Array.isArray(dns.caa) || typeof dns.mta_sts === 'boolean') {
    const tieneCaa = Array.isArray(dns.caa) && dns.caa.length > 0;
    const activos = [dns.ipv6 && 'IPv6 (AAAA)', tieneCaa && 'CAA', dns.mta_sts && 'MTA-STS'].filter(Boolean);
    const todoActivo = dns.ipv6 && tieneCaa && dns.mta_sts;
    lista.push({
      id: 'dns_moderno_v3',
      panel: 'correo',
      codigoNorma: 'ENS · mp.com.3',
      dominioMostrado: domDns,
      severidad: todoActivo ? 'ok' : 'info',
      titulo: todoActivo
        ? 'Estándares DNS modernos activos (IPv6, CAA y MTA-STS)'
        : `Estándares DNS avanzados: ${activos.length ? activos.join(', ') : 'ninguno activo todavía'} (informativo)`,
      subtituloNorma: 'Referencia Basisbeveiliging / Internet.nl · madurez avanzada (no penaliza)',
      queEs: `Comprobación pasiva de conectividad IPv6 (AAAA), restricción de emisores de certificados (CAA) y cifrado obligatorio en correo entrante (MTA-STS) sobre ${domDns}.`,
      porQueImporta: 'CAA impide que una autoridad certificadora no autorizada emita certificados falsos para el ayuntamiento; MTA-STS protege el cifrado del correo entre servidores e IPv6 prepara la infraestructura para el estándar moderno de Internet.',
      laNorma: 'RFC 8659 (CAA), RFC 8461 (MTA-STS), RFC 8200 (IPv6) y medidas mp.com.3 / mp.s.1 del ENS.',
      pruebaTitulo: `IPv6: ${dns.ipv6 ? 'Sí' : 'No'} · CAA: ${tieneCaa ? 'Sí' : 'No'} · MTA-STS: ${dns.mta_sts ? 'Sí' : 'No'}`,
      pruebaContexto: `Consultas DNS AAAA, CAA y TXT (_mta-sts) sobre ${domDns} el ${fecha}.`,
      capturaLiteral: `AAAA (IPv6): ${dns.ipv6 ? 'ACTIVO' : 'No publicado'}\nCAA:         ${tieneCaa ? dns.caa.join(' | ') : 'No publicado'}\nMTA-STS:     ${dns.mta_sts ? 'ACTIVO' : 'No publicado'}`,
      compruebaloTu: `Ejecuta "dig +short AAAA ${domDns}", "dig +short CAA ${domDns}" y "dig +short TXT _mta-sts.${domDns}".`,
      comoSeArregla: 'Publicar registros CAA autorizando solo a la CA utilizada por el concejo, activar MTA-STS junto al proveedor de correo y habilitar registro AAAA si el hosting soporta IPv6.',
      asiQuedaBien: 'El dominio alcanza el estándar técnico de referencia de las administraciones líderes europeas.',
      dondeSeToca: `Zona DNS de ${domDns}.`,
      esfuerzoPrioridad: 'Informativo (nivel avanzado) · No penaliza la puntuación.',
      loQueNoDice: 'Que no exista registro AAAA en el dominio raíz no descarta que exista soporte IPv6 en otros subdominios.'
    });
  }

  // ================= 2. PRIVACIDAD, TRACKERS Y BOTÓN RECHAZAR (PORTADA) =================
  if ((web.trackers || []).length > 0) {
    const empresas = [...new Set(web.trackers.map((t) => t.empresa))].join(', ');
    lista.push({
      id: 'trackers_previos',
      panel: 'privacidad',
      codigoNorma: 'ENS · mp.info.1',
      dominioMostrado: domReal,
      severidad: 'alta',
      titulo: `Se observan ${web.trackers.length} rastreador(es) de terceros cargados antes del consentimiento`,
      subtituloNorma: 'LSSI art. 22.2 · RGPD · ENS (mp.info.1)',
      queEs: `Al abrir la portada sin pulsar "Aceptar" en ningún banner, el navegador realiza peticiones a servidores de terceros (${empresas}).`,
      porQueImporta: 'Comunica la dirección IP y la visita del ciudadano a empresas privadas de publicidad o analítica antes de recabar consentimiento.',
      laNorma: 'Artículo 22.2 de la Ley 34/2002 (LSSI-CE), RGPD, Guía sobre el uso de las cookies de la AEPD y medida mp.info.1 del ENS.',
      pruebaTitulo: `${web.trackers.length} peticiones a dominios de rastreo antes del consentimiento`,
      pruebaContexto: `Navegador real (Chromium/Playwright) sin interacción sobre ${web.url_final || domReal}, leído el ${fecha}.`,
      capturaLiteral: web.trackers.map((t) => `[${t.empresa}] ${t.nombre} -> ${t.url}`).join('\n'),
      compruebaloTu: `Abre ${domReal} en modo incógnito, pulsa F12, ve a Red (Network), recarga sin tocar el aviso de cookies y filtra por "google", "facebook" o "analytics".`,
      comoSeArregla: 'Condicionar la inyección de esos scripts al gestor de consentimiento (CMP) o sustituirlos por analítica alojada en servidores propios sin cookies (ej. Matomo sin cookies).',
      asiQuedaBien: 'En la primera carga limpia solo se realizan peticiones al propio dominio del ayuntamiento y recursos estrictamente técnicos.',
      dondeSeToca: `En la plantilla HTML / gestor de etiquetas del portal ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad alta (riesgo normativo AEPD) · Esfuerzo bajo-medio.',
      loQueNoDice: 'Analiza los rastreadores de nuestra lista pública conocida en la portada.'
    });
  }

  if (pruebaCookies) {
    if (pruebaCookies.respeta_rechazo === false) {
      lista.push({
        id: 'banner_ignora_rechazo',
        panel: 'privacidad',
        codigoNorma: 'ENS · mp.info.1',
        dominioMostrado: domReal,
        severidad: 'alta',
        titulo: `El banner de cookies mantiene rastreadores tras pulsar "${pruebaCookies.texto_boton_rechazar}"`,
        subtituloNorma: 'Guía de Cookies AEPD / RGPD · rechazo efectivo',
        queEs: `La web muestra un botón "${pruebaCookies.texto_boton_rechazar}", pero tras pulsarlo y recargar la portada se siguen observando peticiones a ${(pruebaCookies.trackers_tras_rechazar || []).length} rastreador(es).`,
        porQueImporta: 'Induce al ciudadano a creer que ha desactivado el seguimiento cuando las peticiones a terceros siguen activas.',
        laNorma: 'Artículo 22.2 LSSI-CE, artículo 7 RGPD y Guía sobre el uso de las cookies de la AEPD.',
        pruebaTitulo: `Tras pulsar "${pruebaCookies.texto_boton_rechazar}" y recargar, persistieron ${(pruebaCookies.trackers_tras_rechazar || []).length} trackers`,
        pruebaContexto: `Prueba interactiva automatizada con Playwright sobre ${domReal} el ${fecha}.`,
        capturaLiteral: (pruebaCookies.trackers_tras_rechazar || []).map((t) => `[${t.empresa}] ${t.nombre} -> ${t.url}`).join('\n'),
        compruebaloTu: `Entra en ${domReal} en incógnito, pulsa "${pruebaCookies.texto_boton_rechazar}", abre F12 -> Red (Network), recarga y comprueba si se cargan scripts externos.`,
        comoSeArregla: 'Vincular el gestor de consentimiento (CMP) con los scripts externos para que, ante rechazo, no se inyecten en el DOM.',
        asiQuedaBien: 'Tras rechazar y recargar la página no se dispara ninguna petición hacia dominios de rastreo.',
        dondeSeToca: `Plugin/gestor de cookies (CMP) y plantillas de ${domReal}.`,
        esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo-medio.',
        loQueNoDice: 'Solo pulsa el botón visible en primera capa y realiza una recarga de portada.'
      });
    } else if (pruebaCookies.banner_detectado && !pruebaCookies.tiene_boton_rechazar) {
      lista.push({
        id: 'banner_sin_rechazar',
        panel: 'privacidad',
        codigoNorma: 'ENS · mp.info.1',
        dominioMostrado: domReal,
        severidad: 'media',
        titulo: 'No se observó botón visible de "Rechazar" en la primera capa del aviso de cookies',
        subtituloNorma: 'Guía de Cookies AEPD · rechazar al mismo nivel que aceptar',
        queEs: `Se observó un aviso de cookies con aceptación en ${domReal}, pero no un botón equivalente de "Rechazar" o "Solo necesarias" en primera capa.`,
        porQueImporta: 'La Guía de la AEPD establece que rechazar las cookies debe ser tan sencillo y accesible como aceptarlas.',
        laNorma: 'Guía sobre el uso de las cookies de la AEPD y artículo 22.2 LSSI-CE.',
        pruebaTitulo: `Banner detectado en ${domReal} sin botón de rechazo directo en primera capa`,
        pruebaContexto: `Inspección de botones visibles con Playwright el ${fecha}.`,
        capturaLiteral: `Banner detectado: Sí\nBotón "Rechazar / Solo necesarias" visible en 1ª capa: No`,
        compruebaloTu: `Abre ${domReal} en modo incógnito y comprueba si en el primer aviso aparece un botón claro de "Rechazar".`,
        comoSeArregla: 'Activar la opción "Mostrar botón de rechazar en primera capa" en el plugin o plantilla del banner de cookies.',
        asiQuedaBien: 'El ciudadano puede aceptar o rechazar en un solo clic y con la misma visibilidad.',
        dondeSeToca: `Configuración del banner de cookies de ${domReal}.`,
        esfuerzoPrioridad: 'Prioridad media · Esfuerzo bajo.',
        loQueNoDice: 'Si el botón está dentro de un <iframe> externo aislado o usa un texto no estándar, el detector podría no reconocerlo.'
      });
    } else if (pruebaCookies.respeta_rechazo === true) {
      lista.push({
        id: 'banner_rechazo_ok',
        panel: 'privacidad',
        codigoNorma: 'ENS · mp.info.1',
        dominioMostrado: domReal,
        severidad: 'ok',
        titulo: `El botón de rechazo ("${pruebaCookies.texto_boton_rechazar}") bloquea correctamente el rastreo`,
        subtituloNorma: 'Guía de Cookies AEPD · prueba interactiva superada',
        queEs: `Al pulsar "${pruebaCookies.texto_boton_rechazar}" y recargar la portada, la web respetó la decisión y no disparó rastreadores conocidos.`,
        porQueImporta: 'Demuestra control efectivo del ciudadano sobre su privacidad.',
        laNorma: 'Art. 22.2 LSSI-CE y Guía de Cookies AEPD.',
        pruebaTitulo: `0 rastreadores tras pulsar "${pruebaCookies.texto_boton_rechazar}" y recargar`,
        pruebaContexto: `Prueba interactiva Playwright el ${fecha}.`,
        capturaLiteral: `Botón pulsado: "${pruebaCookies.texto_boton_rechazar}"\nRastreadores tras recarga: 0`,
        compruebaloTu: `Abre ${domReal} en incógnito, rechaza cookies y recarga con F12 -> Red abierto.`,
        comoSeArregla: 'No requiere intervención.',
        asiQuedaBien: 'Cumple con el rechazo efectivo en primera capa.',
        dondeSeToca: 'No requiere intervención.',
        esfuerzoPrioridad: 'Sin acción requerida.',
        loQueNoDice: 'Comprueba la portada tras recargar; páginas internas con mapas o vídeos deben mantener el mismo bloqueo.'
      });
    }
  }

  const sesionSinSameSite = setCookies.filter((c) => c.es_sesion && !c.tiene_samesite);
  if (sesionSinSameSite.length > 0) {
    const ejemplo = sesionSinSameSite[0];
    lista.push({
      id: 'cookie_sesion_sin_samesite',
      panel: 'privacidad',
      codigoNorma: 'ENS · mp.s.2',
      dominioMostrado: domReal,
      severidad: 'baja',
      titulo: 'Una cookie de sesión se emite sin el atributo SameSite',
      subtituloNorma: 'ENS (mp.s.2) / RFC 6265bis · protección de sesiones',
      queEs: `La portada fija una cookie de sesión (${ejemplo.nombre}) sin indicar explícitamente el atributo SameSite.`,
      porQueImporta: 'Refuerza la protección frente a ataques CSRF (peticiones falsificadas entre sitios).',
      laNorma: 'Medida mp.s.2 del ENS (protección de aplicaciones web) y estándar IETF RFC 6265bis.',
      pruebaTitulo: `La cookie ${ejemplo.nombre} se sirve sin atributo SameSite`,
      pruebaContexto: `Cabecera HTTP set-cookie recibida desde ${domReal}, leída el ${fecha}.`,
      capturaLiteral: sesionSinSameSite.map((c) => `Set-Cookie: ${c.nombre}=▒▒▒; ${c.atributos_raw}`).join('\n'),
      compruebaloTu: `Abre la portada con F12 -> Red (Network) -> petición principal -> cabecera "set-cookie" para ${ejemplo.nombre}.`,
      comoSeArregla: 'Añadir "SameSite=Lax" en la configuración de sesiones del servidor o la aplicación.',
      asiQuedaBien: `Set-Cookie: ${ejemplo.nombre}=▒▒▒; Path=/; Secure; HttpOnly; SameSite=Lax`,
      dondeSeToca: `En el servidor de aplicaciones que sirve ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad baja · Esfuerzo bajo (una línea de configuración).',
      loQueNoDice: 'Los navegadores modernos suelen aplicar Lax por defecto si falta, pero declararlo explícitamente evita comportamientos desiguales.'
    });
  }

  const sesionSinSecureHttpOnly = setCookies.filter((c) => c.es_sesion && (!c.tiene_secure || !c.tiene_httponly));
  if (sesionSinSecureHttpOnly.length > 0) {
    const ejemplo = sesionSinSecureHttpOnly[0];
    const faltan = [!ejemplo.tiene_secure && 'Secure', !ejemplo.tiene_httponly && 'HttpOnly'].filter(Boolean).join(' y ');
    lista.push({
      id: 'cookie_sesion_sin_flags',
      panel: 'privacidad',
      codigoNorma: 'ENS · mp.s.2',
      dominioMostrado: domReal,
      severidad: 'media',
      titulo: `Cookie de sesión sin atributo(s) ${faltan}`,
      subtituloNorma: 'ENS (mp.s.2) / OWASP · endurecimiento de sesiones',
      queEs: `La cookie de sesión ${ejemplo.nombre} se entrega sin marcar ${faltan}.`,
      porQueImporta: 'Sin "HttpOnly" un script malicioso (XSS) podría leer la sesión; sin "Secure" la cookie podría viajar sin cifrar.',
      laNorma: 'Medida mp.s.2 del ENS, OWASP Session Management y RFC 6265.',
      pruebaTitulo: `Cabecera Set-Cookie de ${ejemplo.nombre} sin ${faltan}`,
      pruebaContexto: `Respuesta HTTP capturada el ${fecha}.`,
      capturaLiteral: sesionSinSecureHttpOnly.map((c) => `Set-Cookie: ${c.nombre}=▒▒▒; ${c.atributos_raw}`).join('\n'),
      compruebaloTu: `F12 -> Red (Network) -> petición de portada -> cabeceras de respuesta "set-cookie".`,
      comoSeArregla: `Activar las banderas ${faltan} en la configuración de cookies del servidor web o framework.`,
      asiQuedaBien: 'La cookie de sesión solo viaja cifrada (Secure) y es invisible para JavaScript (HttpOnly).',
      dondeSeToca: `Configuración de sesión de ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad media · Esfuerzo bajo.',
      loQueNoDice: 'Solo observa las cookies creadas en portada; una zona autenticada podría emitir otras cookies.'
    });
  }

  if (lista.filter((x) => x.panel === 'privacidad' && x.severidad !== 'ok').length === 0 && !lista.some((x) => x.id === 'banner_rechazo_ok')) {
    lista.push({
      id: 'privacidad_ok',
      panel: 'privacidad',
      codigoNorma: 'ENS · mp.info.1',
      dominioMostrado: domReal,
      severidad: 'ok',
      titulo: 'Sin rastreadores externos ni cookies de sesión desprotegidas en portada',
      subtituloNorma: 'Alineado con LSSI art. 22.2 y ENS (mp.info.1)',
      queEs: 'En la primera carga limpia con navegador real no se observaron trackers conocidos ni cookies de sesión sin banderas básicas.',
      porQueImporta: 'Respeta la privacidad del ciudadano por defecto desde el primer segundo.',
      laNorma: 'Art. 22.2 LSSI-CE, RGPD y medida mp.info.1 del ENS.',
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
      loQueNoDice: 'Solo detecta rastreadores de nuestra lista pública conocida en portada.'
    });
  }

  // ================= 3. CABECERAS DE SEGURIDAD HTTP Y FUGAS DE VERSIÓN =================
  const defCabeceras = [
    {
      id: 'hsts_ausente',
      key: 'hsts',
      rawKey: 'strict-transport-security',
      codigoNorma: 'ENS · mp.com.2',
      severidad: 'media',
      titulo: 'Falta la cabecera HSTS para forzar conexiones cifradas',
      subtituloNorma: 'ENS (RD 311/2022 · mp.com.2) / RFC 6797',
      queEs: 'El servidor no envía la cabecera Strict-Transport-Security que obliga al navegador a usar siempre HTTPS.',
      porQueImporta: 'En una red Wi-Fi pública comprometida, un atacante podría interceptar el primer intento HTTP antes de la redirección a HTTPS.',
      laNorma: 'Medida mp.com.2 del ENS (protección de la confidencialidad) y estándar IETF RFC 6797.',
      comoSeArregla: `Añadir la cabecera Strict-Transport-Security en el servidor (${servidorTipo}).`,
      asiQuedaBien: 'El navegador recordará durante un año que jamás debe conectarse sin cifrar a este ayuntamiento.'
    },
    {
      id: 'csp_ausente',
      key: 'csp',
      rawKey: 'content-security-policy',
      codigoNorma: 'ENS · mp.s.2',
      severidad: 'media',
      titulo: 'No consta cabecera ni meta Content-Security-Policy (CSP)',
      subtituloNorma: 'ENS (RD 311/2022 · mp.s.2) / OWASP · barrera frente a XSS',
      queEs: 'La web no declara al navegador desde qué orígenes está permitido cargar JavaScript, estilos o recursos.',
      porQueImporta: 'Ante una eventual inyección de código (XSS), sin CSP el navegador ejecutará cualquier script externo inyectado.',
      laNorma: 'Medida mp.s.2 del ENS (protección de servicios y aplicaciones web) y especificación W3C CSP.',
      comoSeArregla: `Definir una política CSP en ${servidorTipo} (comenzando en modo "Report-Only" para probar compatibilidad).`,
      asiQuedaBien: 'El navegador bloquea automáticamente cualquier script de orígenes no autorizados.'
    },
    {
      id: 'xframe_ausente',
      key: 'x_frame',
      rawKey: 'x-frame-options',
      codigoNorma: 'ENS · mp.s.2',
      severidad: 'baja',
      titulo: 'Sin protección anti-clickjacking (X-Frame-Options ni CSP frame-ancestors)',
      subtituloNorma: 'ENS (mp.s.2) / RFC 7034 · impide incrustar la web en iframes ajenos',
      queEs: 'El servidor no restringe que una web externa incruste el portal municipal dentro de un marco (<iframe>) invisible.',
      porQueImporta: 'Facilita ataques de clickjacking (secuestro de clics) superponiendo elementos engañosos sobre una página legítima.',
      laNorma: 'Medida mp.s.2 del ENS, RFC 7034 y estándar OWASP Secure Headers.',
      comoSeArregla: `Añadir X-Frame-Options: SAMEORIGIN en ${servidorTipo} (o "frame-ancestors 'self'" en CSP).`,
      asiQuedaBien: 'Solo el propio dominio del ayuntamiento podrá incrustar sus páginas en marcos.'
    },
    {
      id: 'xcontent_ausente',
      key: 'x_content_type',
      rawKey: 'x-content-type-options',
      codigoNorma: 'ENS · mp.s.2',
      severidad: 'baja',
      titulo: 'Falta la cabecera X-Content-Type-Options: nosniff',
      subtituloNorma: 'ENS (mp.s.2) / OWASP · protección frente a MIME sniffing',
      queEs: 'El servidor no instruye al navegador a respetar estrictamente el tipo MIME declarado en cada archivo.',
      porQueImporta: 'Evita que el navegador interprete un documento adjunto manipulado como si fuera código JavaScript ejecutable.',
      laNorma: 'Medida mp.s.2 del ENS y OWASP Secure Headers.',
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
      codigoNorma: h.codigoNorma,
      dominioMostrado: domReal,
      severidad: h.severidad,
      titulo: h.titulo,
      subtituloNorma: h.subtituloNorma,
      queEs: h.queEs,
      porQueImporta: h.porQueImporta,
      laNorma: h.laNorma,
      pruebaTitulo: `Cabecera "${h.rawKey}" no observada en la respuesta principal`,
      pruebaContexto: `Respuesta HTTP de ${web.url_final || domReal}, leída el ${fecha}.`,
      capturaLiteral: `Buscado: ${h.rawKey} -> AUSENTE\n\nCabeceras sí recibidas:\n${presentesTxt}`,
      compruebaloTu: `Ejecuta "curl -sI https://${domReal} | grep -i ${h.rawKey}" o abre F12 -> Red -> documento principal.`,
      comoSeArregla: h.comoSeArregla,
      snippetServidor: snippetCabecera(h.key, servidorTipo),
      servidorEtiqueta: servidorTipo,
      asiQuedaBien: h.asiQuedaBien,
      dondeSeToca: `Servidor web (${servidorTipo}), proxy inverso o WAF de ${domReal}.`,
      esfuerzoPrioridad: `Prioridad ${h.severidad} · Esfuerzo bajo (salvo CSP que requiere validación previa).`,
      loQueNoDice: 'Solo revisa la respuesta de portada; subdominios o aplicaciones internas podrían enviar cabeceras distintas.'
    });
  });

  if ((tec.fugas_version || []).length > 0) {
    lista.push({
      id: 'fuga_version_servidor',
      panel: 'cabeceras',
      codigoNorma: 'ENS · mp.s.2',
      dominioMostrado: domReal,
      severidad: 'baja',
      titulo: `El servidor expone versiones exactas de software en sus cabeceras (${tec.fugas_version.length})`,
      subtituloNorma: 'ENS (mp.s.2) / OWASP · endurecimiento y minimización de fuga de información',
      queEs: `La respuesta HTTP anuncia públicamente la versión del servidor o lenguaje (${tec.fugas_version.join(' · ')}).`,
      porQueImporta: 'Facilita a escáneres automáticos buscar exploits específicos contra esa versión exacta.',
      laNorma: 'Medida mp.s.2 del ENS (protección de servicios web) y guías OWASP Hardening.',
      pruebaTitulo: `Cabeceras con versión expuesta en ${domReal}`,
      pruebaContexto: `Respuesta HTTP capturada el ${fecha}.`,
      capturaLiteral: tec.fugas_version.join('\n'),
      compruebaloTu: `Ejecuta "curl -sI https://${domReal} | grep -iE 'server|x-powered-by|liferay'".`,
      comoSeArregla: `Ocultar los tokens de versión y eliminar X-Powered-By en la configuración de ${servidorTipo}.`,
      snippetServidor: snippetOcultarVersion(servidorTipo),
      servidorEtiqueta: servidorTipo,
      asiQuedaBien: 'El servidor responde sin revelar números exactos de versión de Apache, Nginx, PHP o Liferay.',
      dondeSeToca: `Configuración global del servidor (${servidorTipo}) o php.ini.`,
      esfuerzoPrioridad: 'Prioridad baja · Esfuerzo mínimo (2 líneas de configuración).',
      loQueNoDice: 'Ocultar la cabecera no sustituye mantener el servidor actualizado con parches de seguridad.'
    });
  }

  if (faltanCab.length === 0 && web.accesible !== false && (tec.fugas_version || []).length === 0) {
    lista.push({
      id: 'cabeceras_ok',
      panel: 'cabeceras',
      codigoNorma: 'ENS · mp.s.2',
      dominioMostrado: domReal,
      severidad: 'ok',
      titulo: 'Las 4 cabeceras defensivas principales están activas y sin fugas de versión',
      subtituloNorma: 'ENS (mp.s.2) / OWASP Secure Headers · correcto',
      queEs: 'El servidor envía HSTS, CSP, protección anti-clickjacking y X-Content-Type-Options sin exponer versiones exactas.',
      porQueImporta: 'Añade capas defensivas directamente en el navegador del ciudadano.',
      laNorma: 'Medida mp.s.2 del ENS y OWASP Secure Headers Project.',
      pruebaTitulo: '4 de 4 cabeceras verificadas en la respuesta HTTP',
      pruebaContexto: `Captura del ${fecha}.`,
      capturaLiteral: Object.entries(cabRaw).map(([k, v]) => `${k}: ${v}`).join('\n') || 'Cabeceras defensivas verificadas.',
      compruebaloTu: `Ejecuta "curl -sI https://${domReal}" y revisa las cabeceras de respuesta.`,
      comoSeArregla: 'No requiere cambios urgentes; revisar periódicamente que la CSP evite directivas laxas innecesarias.',
      asiQuedaBien: 'Todas las cabeceras básicas están activas.',
      dondeSeToca: 'No requiere intervención.',
      esfuerzoPrioridad: 'Sin acción requerida.',
      loQueNoDice: 'Comprueba la presencia de CSP, pero no audita si su política interna contiene "unsafe-inline".'
    });
  }

  // ================= 4. SEDE ELECTRÓNICA =================
  if (!sede.detectada) {
    lista.push({
      id: 'sede_no_estandar',
      panel: 'sede',
      codigoNorma: 'Ley 40/2015',
      dominioMostrado: sede.dominio || `sede.${domReal}`,
      severidad: 'baja',
      titulo: 'No se localizó automáticamente la Sede Electrónica en la captura',
      subtituloNorma: 'Ley 40/2015 (art. 38) · acceso directo y verificable a la sede',
      queEs: `Ni el rastreo de enlaces de portada ni los patrones habituales (sede.${domReal}, *.sedelectronica.es) devolvieron una sede activa en esta captura.`,
      porQueImporta: 'Dificulta que el ciudadano encuentre el registro electrónico oficial de forma directa.',
      laNorma: 'Artículo 38 de la Ley 40/2015 (LRJSP) sobre identificación y acceso a sedes electrónicas.',
      pruebaTitulo: `Sin enlace de sede detectado en ${domReal} ni respuesta en sede.${domReal}`,
      pruebaContexto: `Rastreo de portada y prueba TLS puerto 443 realizada el ${fecha}.`,
      capturaLiteral: `Portada: sin enlace etiquetado como Sede Electrónica\nTLS sede.${domReal}:443 -> Sin respuesta`,
      compruebaloTu: `Entra en https://${domReal} y busca manualmente el enlace a la Sede Electrónica.`,
      comoSeArregla: 'Publicar un enlace claro en portada con el texto "Sede Electrónica" (con texto accesible, no solo imagen sin alt).',
      asiQuedaBien: 'Cualquier ciudadano localiza la sede oficial en un clic desde la portada.',
      dondeSeToca: `Portada web y DNS de ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad baja · Esfuerzo bajo.',
      loQueNoDice: 'No prueba que el ayuntamiento carezca de sede electrónica; puede estar enlazada mediante una imagen sin texto alternativo o bajo una ruta interna.'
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
      codigoNorma: 'ENS · mp.com.2',
      dominioMostrado: sedeDom,
      severidad: sslSedeMal ? 'alta' : (sslSedePronto ? 'media' : 'ok'),
      titulo: sslSedeMal
        ? 'Error en el certificado HTTPS de la Sede Electrónica'
        : sslSedePronto
          ? `El certificado SSL de la Sede caduca en ${sede.ssl.dias_restantes} días`
          : `Certificado SSL de la Sede vigente (${sede.ssl.dias_restantes} días) · ${sede.plataforma || 'Sede oficial'}`,
      subtituloNorma: 'ENS (mp.com.2) · Ley 40/2015 (art. 38)',
      queEs: `Sede localizada en ${sedeDom} (${sede.origen || 'automático'}) gestionada mediante "${sede.plataforma || 'plataforma web'}".`,
      porQueImporta: 'En la Sede Electrónica los vecinos firman con DNIe/Cl@ve y envían documentos oficiales; el cifrado TLS ininterrumpido es crítico.',
      laNorma: 'Art. 38 de la Ley 40/2015 (LRJSP) y medida mp.com.2 del ENS.',
      pruebaTitulo: sslSedeMal
        ? `Fallo al validar SSL en ${sedeDom}:443`
        : `Certificado válido hasta ${sede.ssl.caduca || 'fecha registrada'} (${sede.ssl.dias_restantes} días)`,
      pruebaContexto: `Handshake TLS directo al puerto 443 de ${sedeDom} el ${fecha}.`,
      capturaLiteral: sslSedeMal
        ? `URL: ${sedeUrl}\nError SSL: ${sede.ssl?.error || 'Certificado no válido'}`
        : `URL: ${sedeUrl}\nPlataforma: ${sede.plataforma || 'N/D'}\nEmisor SSL: ${sede.ssl.emisor || 'N/D'}\nTLS: ${sede.ssl.tls_version || 'HTTPS'}\nCaduca: ${sede.ssl.caduca || 'N/D'} (${sede.ssl.dias_restantes} días)`,
      compruebaloTu: `Abre ${sedeUrl} en tu navegador y pulsa en el candado junto a la dirección.`,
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
        !sedeCab.x_frame && 'Anti-Clickjacking (X-Frame / frame-ancestors)',
        !sedeCab.x_content_type && 'X-Content-Type-Options'
      ].filter(Boolean);

      const presentesSede = Object.entries(sedeCabRaw).map(([k, v]) => `${k}: ${v}`).join('\n') || '(ninguna de las 4 cabeceras detectada)';

      if (faltanSede.length > 0) {
        lista.push({
          id: 'sede_cabeceras_faltan',
          panel: 'sede',
          codigoNorma: 'ENS · mp.s.2',
          dominioMostrado: sedeDom,
          severidad: faltanSede.length >= 3 ? 'alta' : 'media',
          titulo: `A la Sede Electrónica le faltan ${faltanSede.length} cabecera(s) de seguridad HTTP`,
          subtituloNorma: 'ENS (RD 311/2022 · mp.s.2) · protección del portal de trámites',
          queEs: `En la captura de la sede (${sedeDom}) no constan: ${faltanSede.join(', ')}.`,
          porQueImporta: 'Una Sede Electrónica gestiona trámites y datos sensibles; las cabeceras defensivas son esenciales frente a degradación de tráfico, XSS o clickjacking.',
          laNorma: 'Medida mp.s.2 del ENS y guías OWASP Secure Headers.',
          pruebaTitulo: `${4 - faltanSede.length} de 4 cabeceras presentes en ${sedeDom}`,
          pruebaContexto: `Respuesta HTTP de ${sedeUrl} capturada con Playwright el ${fecha}.`,
          capturaLiteral: `Faltan:\n- ${faltanSede.join('\n- ')}\n\nCabeceras sí recibidas:\n${presentesSede}`,
          compruebaloTu: `Ejecuta "curl -sI ${sedeUrl}" o abre F12 -> Red -> petición principal de la sede.`,
          comoSeArregla: `Solicitar al responsable técnico (${sede.plataforma || sedeDom}) activar las cabeceras faltantes en el servidor o balanceador.`,
          asiQuedaBien: 'Las 4 cabeceras defensivas activas en el portal donde el ciudadano presenta instancias.',
          dondeSeToca: `Infraestructura de ${sedeDom} (${sede.plataforma || 'proveedor de sede'}).`,
          esfuerzoPrioridad: `Prioridad ${faltanSede.length >= 3 ? 'alta' : 'media'} · Si usa una plataforma compartida (${sede.plataforma || 'SaaS'}), corregirlo beneficia a múltiples concejos a la vez.`,
          loQueNoDice: 'Solo inspecciona la página inicial de la sede; pasarelas de firma internas podrían enviar cabeceras distintas.'
        });
      } else {
        lista.push({
          id: 'sede_cabeceras_ok',
          panel: 'sede',
          codigoNorma: 'ENS · mp.s.2',
          dominioMostrado: sedeDom,
          severidad: 'ok',
          titulo: 'La Sede Electrónica envía las 4 cabeceras de seguridad HTTP',
          subtituloNorma: 'ENS (mp.s.2) / OWASP Secure Headers · correcto',
          queEs: `El servidor de ${sedeDom} devuelve HSTS, CSP, protección anti-clickjacking y X-Content-Type-Options.`,
          porQueImporta: 'Refuerza la seguridad del navegador mientras el vecino realiza trámites electrónicos.',
          laNorma: 'Medida mp.s.2 del ENS y OWASP Secure Headers.',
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
          codigoNorma: 'ENS · mp.info.1',
          dominioMostrado: sedeDom,
          severidad: 'alta',
          titulo: `La Sede Electrónica carga ${sedeWeb.trackers.length} rastreador(es) de terceros sin consentimiento`,
          subtituloNorma: 'LSSI art. 22.2 · RGPD · ENS (mp.info.1)',
          queEs: `Al abrir la sede oficial (${sedeDom}) sin aceptar cookies, se observan peticiones hacia ${empSede}.`,
          porQueImporta: 'Una Sede Electrónica es un registro público oficial donde se realizan trámites privados: no debería informar a terceros del acceso del ciudadano.',
          laNorma: 'Art. 22.2 LSSI-CE, RGPD y medida mp.info.1 del ENS.',
          pruebaTitulo: `${sedeWeb.trackers.length} petición(es) a rastreadores al abrir ${sedeDom}`,
          pruebaContexto: `Captura Playwright sin interacción sobre ${sedeUrl} el ${fecha}.`,
          capturaLiteral: sedeWeb.trackers.map((t) => `[${t.empresa}] ${t.nombre} -> ${t.url}`).join('\n'),
          compruebaloTu: `Abre ${sedeUrl} en ventana incógnito con F12 -> Red (Network) sin tocar el banner.`,
          comoSeArregla: 'Retirar la analítica de terceros de la Sede Electrónica o bloquearla hasta consentimiento expreso.',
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
          codigoNorma: 'ENS · mp.s.2',
          dominioMostrado: sedeDom,
          severidad: soloSameSite ? 'baja' : 'media',
          titulo: `Cookie de sesión de la Sede (${c0.nombre}) sin atributo(s): ${faltanFlags}`,
          subtituloNorma: 'ENS (mp.s.2) / RFC 6265bis · protección de sesiones en trámites',
          queEs: `La Sede Electrónica entrega la cookie de sesión "${c0.nombre}" omitiendo ${faltanFlags}.`,
          porQueImporta: 'En una sede donde se realizan trámites con identidad legal, las cookies de sesión deben llevar Secure, HttpOnly y SameSite explícito.',
          laNorma: 'Medida mp.s.2 del ENS, RFC 6265bis y OWASP Session Management.',
          pruebaTitulo: `Cabecera Set-Cookie de ${c0.nombre} en ${sedeDom} sin ${faltanFlags}`,
          pruebaContexto: `Respuesta HTTP de ${sedeUrl} leída el ${fecha}.`,
          capturaLiteral: sedeSesionDebil.map((c) => `Set-Cookie: ${c.nombre}=▒▒▒; ${c.atributos_raw}`).join('\n'),
          compruebaloTu: `Abre ${sedeUrl} con F12 -> Red -> primera respuesta -> mira "set-cookie" para ${c0.nombre}.`,
          comoSeArregla: `Configurar el servidor de aplicaciones de la sede para emitir ${c0.nombre} con "Secure; HttpOnly; SameSite=Lax".`,
          asiQuedaBien: `Set-Cookie: ${c0.nombre}=▒▒▒; Path=/; Secure; HttpOnly; SameSite=Lax`,
          dondeSeToca: `Servidor de aplicaciones de ${sedeDom} (${sede.plataforma || 'proveedor de sede'}).`,
          esfuerzoPrioridad: `Prioridad ${soloSameSite ? 'baja' : 'media'} · Esfuerzo bajo.`,
          loQueNoDice: 'Analiza la cookie emitida antes de autenticarse.'
        });
      } else if ((sedeWeb.trackers || []).length === 0) {
        lista.push({
          id: 'sede_privacidad_ok',
          panel: 'sede',
          codigoNorma: 'ENS · mp.info.1',
          dominioMostrado: sedeDom,
          severidad: 'ok',
          titulo: 'Sede Electrónica sin rastreadores previos y con cookies de sesión correctas',
          subtituloNorma: 'LSSI / RGPD / ENS (mp.info.1 y mp.s.2) · correcto',
          queEs: `Al abrir ${sedeDom} no se observaron trackers externos ni cookies de sesión desprotegidas.`,
          porQueImporta: 'Protege tanto la privacidad del trámite como la seguridad de la sesión.',
          laNorma: 'Art. 22.2 LSSI-CE y medidas mp.info.1 / mp.s.2 del ENS.',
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
        codigoNorma: 'RD 1112/2018',
        dominioMostrado: domReal,
        severidad: ps.accesibilidad < 65 ? 'alta' : 'media',
        titulo: `Accesibilidad móvil mejorable (${ps.accesibilidad}/100 en Lighthouse)`,
        subtituloNorma: 'Real Decreto 1112/2018 · accesibilidad web del sector público',
        queEs: 'La auditoría automática de Google Lighthouse detecta barreras en móvil (contraste, etiquetas de botones o textos alternativos).',
        porQueImporta: 'Dificulta que personas mayores, con baja visión o con lectores de pantalla consulten bandos o trámites municipales.',
        laNorma: 'Real Decreto 1112/2018 sobre accesibilidad de los sitios web del sector público (norma UNE-EN 301 549).',
        pruebaTitulo: `Lighthouse Móvil: Accesibilidad ${ps.accesibilidad}/100 · Rendimiento ${ps.rendimiento}/100`,
        pruebaContexto: `Consulta a Google PageSpeed Insights API v5 (móvil) el ${fecha}.`,
        capturaLiteral: `Lighthouse Mobile (${domReal})\n- Accessibility: ${ps.accesibilidad}/100\n- Performance:   ${ps.rendimiento}/100`,
        compruebaloTu: `Entra en pagespeed.web.dev, introduce https://${domReal} y revisa "Accesibilidad" en la pestaña Móvil.`,
        comoSeArregla: 'Corregir contrastes de color (ratio ≥ 4.5:1), añadir atributos alt en imágenes, etiquetas en formularios y orden lógico de encabezados.',
        asiQuedaBien: 'Una nota igual o superior a 90/100 en Lighthouse móvil facilita el uso a toda la ciudadanía.',
        dondeSeToca: `Tema visual (HTML/CSS) y gestor de contenidos de ${domReal}.`,
        esfuerzoPrioridad: 'Prioridad alta (obligación legal) · Esfuerzo medio.',
        loQueNoDice: 'Las herramientas automáticas solo detectan en torno al 30-40 % de las barreras; la conformidad total requiere auditoría manual.'
      });
    } else {
      lista.push({
        id: 'accesibilidad_ok',
        panel: 'pagespeed',
        codigoNorma: 'RD 1112/2018',
        dominioMostrado: domReal,
        severidad: 'ok',
        titulo: `Buena nota automática de accesibilidad (${ps.accesibilidad}/100)`,
        subtituloNorma: 'RD 1112/2018 · controles automáticos superados',
        queEs: `Google Lighthouse otorga ${ps.accesibilidad}/100 en accesibilidad móvil y ${ps.rendimiento}/100 en rendimiento.`,
        porQueImporta: 'Indica buen cuidado en contrastes, estructura HTML y etiquetado para tecnologías de apoyo.',
        laNorma: 'Real Decreto 1112/2018.',
        pruebaTitulo: `Accesibilidad ${ps.accesibilidad}/100 · Rendimiento ${ps.rendimiento}/100`,
        pruebaContexto: `API Google PageSpeed Insights (móvil) el ${fecha}.`,
        capturaLiteral: `Accessibility: ${ps.accesibilidad}/100\nPerformance:   ${ps.rendimiento}/100`,
        compruebaloTu: `Comprueba https://${domReal} en pagespeed.web.dev.`,
        comoSeArregla: ps.rendimiento < 50 ? 'Conviene optimizar el peso de imágenes para mejorar la velocidad móvil.' : 'Mantener estas prácticas al publicar nuevos contenidos y PDFs.',
        asiQuedaBien: 'Portal usable y rápido en teléfonos móviles.',
        dondeSeToca: `Gestor de contenidos de ${domReal}.`,
        esfuerzoPrioridad: 'Mantenimiento continuo.',
        loQueNoDice: 'No evalúa si los PDFs adjuntos son accesibles ni realiza pruebas manuales con lector de pantalla.'
      });
    }
  }

  if (accLegal) {
    if (!accLegal.encontrada) {
      lista.push({
        id: 'declaracion_acc_ausente',
        panel: 'pagespeed',
        codigoNorma: 'RD 1112/2018',
        dominioMostrado: domReal,
        severidad: 'media',
        titulo: 'No consta enlace visible en portada a la Declaración de Accesibilidad',
        subtituloNorma: 'Real Decreto 1112/2018 (art. 15) · enlace obligatorio en webs públicas',
        queEs: `Al rastrear los enlaces visibles de ${domReal} no apareció ninguno etiquetado como "Accesibilidad" o "Declaración de accesibilidad".`,
        porQueImporta: 'La declaración informa del grado de cumplimiento y ofrece el canal legal para solicitar información accesible o presentar quejas.',
        laNorma: 'Artículo 15 del Real Decreto 1112/2018 (Directiva UE 2016/2102).',
        pruebaTitulo: `Sin enlace de accesibilidad localizado en la portada de ${domReal}`,
        pruebaContexto: `Rastreo de enlaces del DOM de ${domReal} el ${fecha}.`,
        capturaLiteral: `Buscado en <a> de portada: "accesibilidad" / "declaracion de accesibilidad" -> No encontrado`,
        compruebaloTu: `Baja al pie de página de https://${domReal} y comprueba si existe un enlace visible llamado "Accesibilidad".`,
        comoSeArregla: 'Publicar la Declaración usando el modelo oficial del Observatorio de Accesibilidad Web (OAW) y enlazarla en el pie de página.',
        asiQuedaBien: 'Enlace permanente visible hacia la declaración oficial revisada anualmente.',
        dondeSeToca: `Pie de página y gestor de contenidos de ${domReal}.`,
        esfuerzoPrioridad: 'Prioridad media · Esfuerzo bajo.',
        loQueNoDice: 'Si el enlace estuviera oculto en un submenú que no se renderiza en el DOM inicial, podría no haberse capturado.'
      });
    } else if (!accLegal.http_ok) {
      lista.push({
        id: 'declaracion_acc_rota',
        panel: 'pagespeed',
        codigoNorma: 'RD 1112/2018',
        dominioMostrado: domReal,
        severidad: 'alta',
        titulo: `El enlace a la Declaración de Accesibilidad devuelve error (HTTP ${accLegal.http_status || 'Error'})`,
        subtituloNorma: 'Real Decreto 1112/2018 (art. 15) · página no accesible',
        queEs: `La portada enlaza a ${accLegal.url}, pero al abrirla el servidor devuelve error.`,
        porQueImporta: 'Impide consultar el estado de accesibilidad o ejercer el derecho de reclamación.',
        laNorma: 'Artículo 15 del Real Decreto 1112/2018.',
        pruebaTitulo: `Error HTTP ${accLegal.http_status || 'de conexión'} en ${accLegal.url}`,
        pruebaContexto: `Petición GET verificada el ${fecha}.`,
        capturaLiteral: `URL: ${accLegal.url}\nEstado: ${accLegal.http_status || accLegal.error || 'Error'}`,
        compruebaloTu: `Abre ${accLegal.url} en tu navegador y comprueba la respuesta.`,
        comoSeArregla: 'Restaurar la página de Declaración de Accesibilidad o corregir la ruta del enlace.',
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
        codigoNorma: 'RD 1112/2018',
        dominioMostrado: domReal,
        severidad: desactualizada ? 'baja' : 'ok',
        titulo: desactualizada
          ? `Declaración de Accesibilidad publicada, pero su última fecha visible es ${accLegal.anio_revision}`
          : `Declaración de Accesibilidad publicada y accesible${accLegal.anio_revision ? ` (${accLegal.anio_revision})` : ''}`,
        subtituloNorma: 'Real Decreto 1112/2018 · revisión anual obligatoria',
        queEs: `La portada enlaza a ${accLegal.url} (HTTP 200).${accLegal.anio_revision ? ` El año de revisión más reciente detectado en el texto es ${accLegal.anio_revision}.` : ''}`,
        porQueImporta: 'El RD 1112/2018 establece revisar y actualizar la Declaración de Accesibilidad al menos una vez al año.',
        laNorma: 'Artículos 15 y 16 del Real Decreto 1112/2018.',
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
      codigoNorma: 'ENS · mp.com.2',
      dominioMostrado: `${domEnt} → ${hostFin}`,
      severidad: 'media',
      titulo: `La dirección ${domEnt} redirige sin certificado válido hacia la web real (${hostFin})`,
      subtituloNorma: 'ENS (mp.com.2) · certificado incompleto en redirección',
      queEs: `La web real (${hostFin}) sí tiene certificado HTTPS válido (${ssl.dias_restantes} días), pero la dirección de entrada (${domEnt}) redirige sin cubrir su propio nombre en el certificado.`,
      porQueImporta: 'Quien entre desde enlaces antiguos o sin "www." ve una pantalla roja de advertencia antes de llegar a la web oficial.',
      laNorma: 'Medida mp.com.2 del ENS (protección de comunicaciones) y RFC 9110.',
      pruebaTitulo: `Fallo TLS en ${domEnt}:443 · Certificado sí válido en destino ${hostFin}`,
      pruebaContexto: `Doble comprobación TLS realizada el ${fecha}.`,
      capturaLiteral: `1) Entrada (${domEnt}:443):\n   ${ssl.error_entrada || 'Hostname mismatch / certificado no válido'}\n\n2) Destino (${hostFin}:443):\n   Válido · Emisor: ${ssl.emisor || 'CA'} · Caduca: ${ssl.caduca || 'N/D'} (${ssl.dias_restantes} días)`,
      compruebaloTu: `Abre https://${domEnt} en el navegador y observa el aviso previo a la redirección hacia https://${hostFin}.`,
      comoSeArregla: `Incluir ambos nombres (${domEnt} y ${hostFin}) en el mismo certificado SSL (SAN) o emitir un certificado Let's Encrypt para la redirección 301.`,
      asiQuedaBien: `Tanto https://${domEnt} como https://${hostFin} cargan con candado válido sin avisos.`,
      dondeSeToca: `Servidor web o proxy inverso encargado de la redirección de ${domEnt}.`,
      esfuerzoPrioridad: 'Prioridad media · Esfuerzo bajo.',
      loQueNoDice: 'El resto de apartados se han evaluado sobre la web real actual tras la redirección.'
    });
  }

  if ((ssl.tls_obsoletos || []).length > 0) {
    const listaObs = ssl.tls_obsoletos.join(' y ');
    lista.push({
      id: 'tls_obsoleto_activo',
      panel: 'codigo_ssl',
      codigoNorma: 'ENS · mp.com.2',
      dominioMostrado: ssl.host_final || domReal,
      severidad: 'media',
      titulo: `El servidor aún acepta protocolos de cifrado obsoletos (${listaObs})`,
      subtituloNorma: 'ENS (RD 311/2022 · mp.com.2 / CCN-STIC-807) · solo TLS 1.2 y 1.3',
      queEs: `Aunque los navegadores modernos conectan por ${ssl.tls_version || 'TLS 1.2+'}, el servidor de ${ssl.host_final || domReal} sigue aceptando negociar ${listaObs}.`,
      porQueImporta: 'TLS 1.0 y 1.1 tienen vulnerabilidades conocidas, fueron retirados por el IETF (RFC 8996) y están desaconsejados por el CCN-CERT.',
      laNorma: 'Medida mp.com.2 del ENS, guía CCN-STIC-807 y RFC 8996.',
      pruebaTitulo: `Handshake aceptado con ${listaObs} en ${ssl.host_final || domReal}:443`,
      pruebaContexto: `Prueba pasiva de negociación TLS directa al puerto 443 el ${fecha}.`,
      capturaLiteral: `Versión preferente: ${ssl.tls_version || 'N/D'}\nProtocolos obsoletos aceptados: ${listaObs}`,
      compruebaloTu: `Ejecuta "openssl s_client -connect ${ssl.host_final || domReal}:443 -tls1" o revisa el dominio en ssllabs.com/ssltest.`,
      comoSeArregla: `Desactivar TLS 1.0 y TLS 1.1 en ${servidorTipo} dejando activos únicamente TLS 1.2 y TLS 1.3.`,
      snippetServidor: snippetTlsModerno(servidorTipo),
      servidorEtiqueta: servidorTipo,
      asiQuedaBien: 'El servidor rechaza TLS 1.0/1.1 y exige cifrado moderno TLS 1.2 o TLS 1.3.',
      dondeSeToca: `Configuración TLS del servidor (${servidorTipo}) o balanceador de ${ssl.host_final || domReal}.`,
      esfuerzoPrioridad: 'Prioridad media · Esfuerzo bajo (una línea de configuración).',
      loQueNoDice: 'Solo comprueba TLS 1.0 y 1.1; no audita cada suite de cifrado individual dentro de TLS 1.2.'
    });
  }

  if (!ssl.valido || (ssl.dias_restantes != null && ssl.dias_restantes <= 30)) {
    lista.push({
      id: !ssl.valido ? 'ssl_invalido' : 'ssl_caduca_pronto',
      panel: 'codigo_ssl',
      codigoNorma: 'ENS · mp.com.2',
      dominioMostrado: ssl.host_final || domReal,
      severidad: !ssl.valido ? 'alta' : 'media',
      titulo: !ssl.valido
        ? 'El certificado HTTPS principal falla o no es válido'
        : `El certificado HTTPS principal caduca en ${ssl.dias_restantes} días`,
      subtituloNorma: 'ENS (mp.com.2) · cifrado en tránsito obligatorio',
      queEs: !ssl.valido
        ? `No se pudo establecer una conexión HTTPS válida con ${domReal}.`
        : `El certificado SSL actual de ${ssl.host_final || domReal} vence muy pronto (${ssl.caduca || ssl.dias_restantes + ' días'}).`,
      porQueImporta: 'Un certificado caducado o inválido bloquea el acceso a la web y muestra una alerta roja al ciudadano.',
      laNorma: 'Medida mp.com.2 del Esquema Nacional de Seguridad.',
      pruebaTitulo: !ssl.valido ? `Error TLS en ${dom}:443` : `Caducidad próxima: ${ssl.dias_restantes} días`,
      pruebaContexto: `Handshake TLS directo al puerto 443 el ${fecha}.`,
      capturaLiteral: ssl.valido
        ? `Host: ${ssl.host_final || domReal}\nEmisor: ${ssl.emisor}\nCaduca: ${ssl.caduca} (${ssl.dias_restantes} días)`
        : `Error TLS: ${ssl.error || 'No responde o certificado no confiable'}`,
      compruebaloTu: `Abre https://${ssl.host_final || domReal} y pulsa el candado junto a la dirección.`,
      comoSeArregla: 'Instalar un certificado válido y automatizar su renovación periódica (ACME / alertas internas).',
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
      codigoNorma: 'ENS · op.exp.4',
      dominioMostrado: domReal,
      severidad: lib.estado === 'critico' ? 'alta' : 'media',
      titulo: `Usa ${lib.nombre} v${lib.version} (versión sin soporte oficial)`,
      subtituloNorma: 'ENS (RD 311/2022 · op.exp.4) · mantenimiento y actualizaciones',
      queEs: `La portada carga ${lib.nombre} en su versión ${lib.version}, que ha superado su ciclo de mantenimiento oficial.`,
      porQueImporta: lib.detalle,
      laNorma: 'Medida op.exp.4 del ENS (mantenimiento y actualizaciones de seguridad) y avisos CVE públicos.',
      pruebaTitulo: `Script observado en el DOM: ${lib.nombre} v${lib.version}`,
      pruebaContexto: `Etiqueta <script src="..."> extraída del HTML renderizado de ${domReal} el ${fecha}.`,
      capturaLiteral: `<script src="${lib.src}"></script>`,
      compruebaloTu: `Abre ${domReal}, pulsa Ctrl+U o F12 -> Elementos y busca "${lib.nombre.toLowerCase()}".`,
      comoSeArregla: `Actualizar ${lib.nombre} a su rama estable actual (jQuery 3.7+ o Bootstrap 5.3+) verificando compatibilidad visual.`,
      asiQuedaBien: 'Todas las dependencias servidas al navegador cuentan con soporte y parches vigentes.',
      dondeSeToca: `Plantilla frontend o gestor de contenidos (${tec.cms || 'CMS'}) de ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad media-alta · Esfuerzo medio.',
      loQueNoDice: 'Detectar una librería antigua muestra deuda de mantenimiento, pero no prueba por sí solo explotabilidad directa.'
    });
  });

  if (lista.filter((x) => x.panel === 'codigo_ssl').length === 0) {
    lista.push({
      id: 'codigo_ssl_ok',
      panel: 'codigo_ssl',
      codigoNorma: 'ENS · mp.com.2',
      dominioMostrado: domReal,
      severidad: 'ok',
      titulo: `Certificado HTTPS vigente (${ssl.dias_restantes} días${ssl.tls_version ? ` · ${ssl.tls_version}` : ''}) y sin librerías vulnerables`,
      subtituloNorma: 'ENS (mp.com.2 y op.exp.4) · correcto según controles aplicados',
      queEs: `El certificado emitido por ${ssl.emisor || 'CA válida'} está en vigor, no acepta TLS 1.0/1.1 y no se observaron versiones antiguas de jQuery o Bootstrap.`,
      porQueImporta: 'Garantiza cifrado moderno activo y reduce la superficie de ataque en el navegador.',
      laNorma: 'Medidas mp.com.2 y op.exp.4 del ENS.',
      pruebaTitulo: `SSL válido (${ssl.dias_restantes} días) · ${(web.librerias || []).length} librerías revisadas`,
      pruebaContexto: `Comprobación TLS + DOM del ${fecha}.`,
      capturaLiteral: `SSL Emisor: ${ssl.emisor || 'N/D'} (quedan ${ssl.dias_restantes} días)\nTLS negociado: ${ssl.tls_version || 'HTTPS'} (sin TLS 1.0/1.1)\nLibrerías: ${(web.librerias || []).map((l) => `${l.nombre} v${l.version} [${l.estado}]`).join(', ') || 'Ninguna jQuery/Bootstrap expuesta'}`,
      compruebaloTu: `Pulsa el candado en https://${domReal} y revisa los scripts en F12 -> Fuentes.`,
      comoSeArregla: 'Mantener las actualizaciones periódicas del gestor de contenidos y certificados.',
      asiQuedaBien: 'Ya está en buen estado.',
      dondeSeToca: 'No requiere intervención.',
      esfuerzoPrioridad: 'Sin acción requerida.',
      loQueNoDice: 'Si las librerías van empaquetadas sin número de versión en el nombre, el detector automático podría no identificarlas.'
    });
  }

  if (secTxt) {
    lista.push({
      id: secTxt.presente ? 'security_txt_ok' : 'security_txt_info',
      panel: 'codigo_ssl',
      codigoNorma: 'ENS · op.exp.7',
      dominioMostrado: domReal,
      severidad: secTxt.presente ? 'ok' : 'info',
      titulo: secTxt.presente
        ? 'Publica archivo /.well-known/security.txt (canal de aviso de vulnerabilidades)'
        : 'No consta archivo /.well-known/security.txt (buena práctica RFC 9116)',
      subtituloNorma: 'ENS (op.exp.7) / RFC 9116 · divulgación coordinada (no penaliza)',
      queEs: secTxt.presente
        ? 'El portal publica el estándar security.txt indicando un contacto oficial para reportar incidencias de ciberseguridad.'
        : `No se encontró el archivo público /.well-known/security.txt en ${domReal}.`,
      porQueImporta: 'Si un investigador o ciudadano descubre una exposición de datos, este archivo indica al instante a qué buzón técnico oficial avisar.',
      laNorma: 'Estándar IETF RFC 9116 y medida op.exp.7 del ENS (gestión de incidentes).',
      pruebaTitulo: secTxt.presente ? `Archivo security.txt válido en ${secTxt.url}` : `No encontrado en ${secTxt.url}`,
      pruebaContexto: `Petición HTTP GET a /.well-known/security.txt el ${fecha}.`,
      capturaLiteral: secTxt.presente ? secTxt.extracto : `GET ${secTxt.url} -> 404 / No presente`,
      compruebaloTu: `Abre ${secTxt.url} en tu navegador.`,
      comoSeArregla: secTxt.presente
        ? 'Revisar la fecha "Expires" antes de que caduque.'
        : 'Subir un archivo de texto plano en /.well-known/security.txt con el correo de informática o del DPD.',
      snippetServidor: secTxt.presente
        ? null
        : `# Contenido de /.well-known/security.txt:\nContact: mailto:seguridad@${domReal}\nPreferred-Languages: es, ast\nExpires: 2027-12-31T23:59:00.000Z`,
      servidorEtiqueta: 'Archivo de texto',
      asiQuedaBien: 'Cualquier aviso urgente de seguridad llega directo al equipo responsable.',
      dondeSeToca: `Carpeta pública /.well-known/ del servidor web de ${domReal}.`,
      esfuerzoPrioridad: secTxt.presente ? 'Sin acción requerida.' : 'Informativo (madurez avanzada) · Cuesta 2 minutos y no resta puntos.',
      loQueNoDice: 'No verifica que el buzón listado en Contact: sea atendido activamente.'
    });
  }

  // ================= 7. OBLIGACIONES MUNICIPALES, FORMULARIOS Y SUPERFICIE PASIVA (v3.0) =================
  const todosHttp = [
    ...(formsPortada?.inseguros_http || []).map((f) => ({ ...f, origen: 'Portada' })),
    ...(formsSede?.inseguros_http || []).map((f) => ({ ...f, origen: 'Sede' })),
  ];
  const todosGetSens = [
    ...(formsPortada?.get_sensibles || []).map((f) => ({ ...f, origen: 'Portada' })),
    ...(formsSede?.get_sensibles || []).map((f) => ({ ...f, origen: 'Sede' })),
  ];
  const todosExternos = [
    ...(formsPortada?.externos || []).map((f) => ({ ...f, origen: 'Portada' })),
    ...(formsSede?.externos || []).map((f) => ({ ...f, origen: 'Sede' })),
  ];

  if (todosHttp.length > 0) {
    lista.push({
      id: 'formularios_http',
      panel: 'obligaciones',
      codigoNorma: 'ENS · mp.com.2',
      dominioMostrado: domReal,
      severidad: 'alta',
      titulo: `Se observaron ${todosHttp.length} formulario(s) que apuntan a direcciones HTTP sin cifrar`,
      subtituloNorma: 'ENS (mp.com.2) · confidencialidad en envío de formularios',
      queEs: `Al inspeccionar los elementos <form> del portal se detectaron formularios cuyo atributo action apunta a "http://" en lugar de "https://".`,
      porQueImporta: 'Los datos introducidos por el ciudadano en ese formulario podrían enviarse en texto claro antes de una eventual redirección.',
      laNorma: 'Medida mp.com.2 del ENS (protección de la confidencialidad en tránsito).',
      pruebaTitulo: `${todosHttp.length} formulario(s) con action="http://..."`,
      pruebaContexto: `Inspección pasiva del DOM con Playwright el ${fecha}.`,
      capturaLiteral: todosHttp.map((f) => `[${f.origen}] ${f.method} -> ${f.action} (${f.n_campos} campos)`).join('\n'),
      compruebaloTu: `Abre ${domReal}, pulsa F12 -> Elementos, busca "<form" y revisa el atributo "action".`,
      comoSeArregla: 'Cambiar el atributo action del formulario a una ruta relativa ("/buscar") o con protocolo "https://".',
      asiQuedaBien: 'Todos los formularios envían los datos exclusivamente sobre conexiones cifradas HTTPS.',
      dondeSeToca: `Plantillas HTML / CMS de ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad alta · Esfuerzo bajo.',
      loQueNoDice: 'Inspecciona únicamente los formularios presentes en la portada y en la pantalla de entrada de la sede.'
    });
  }

  if (todosGetSens.length > 0) {
    lista.push({
      id: 'formularios_get_sensible',
      panel: 'obligaciones',
      codigoNorma: 'ENS · mp.s.2',
      dominioMostrado: domReal,
      severidad: 'media',
      titulo: `Se observaron ${todosGetSens.length} formulario(s) con método GET y campos sensibles`,
      subtituloNorma: 'ENS (mp.s.2) / OWASP · evitar exposición de datos en la URL',
      queEs: 'Un formulario que incluye campos de tipo contraseña, correo, teléfono o DNI está configurado con method="GET".',
      porQueImporta: 'El método GET añade los valores escritos a la dirección web (URL), quedando grabados en el historial del navegador y en los logs de servidores y proxies.',
      laNorma: 'Medida mp.s.2 del ENS y buenas prácticas OWASP de manejo de formularios.',
      pruebaTitulo: `${todosGetSens.length} formulario(s) GET con campos sensibles`,
      pruebaContexto: `Inspección pasiva de <form> el ${fecha}.`,
      capturaLiteral: todosGetSens.map((f) => `[${f.origen}] GET -> ${f.action} (${f.n_campos} campos)`).join('\n'),
      compruebaloTu: `Inspecciona los <form> de la página con F12 -> Elementos y verifica su atributo "method".`,
      comoSeArregla: 'Cambiar el envío del formulario a method="POST" siempre que recoja datos personales o credenciales.',
      asiQuedaBien: 'Los datos personales viajan en el cuerpo cifrado de la petición POST y nunca en la URL.',
      dondeSeToca: `Código de la plantilla de formularios de ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad media · Esfuerzo bajo.',
      loQueNoDice: 'Deduce sensibilidad por el tipo o nombre técnico del campo (<input type="password"> o nombres como email/dni/telefono); puede existir algún buscador con nombres genéricos.'
    });
  }

  if (todosExternos.length > 0) {
    lista.push({
      id: 'formularios_externos',
      panel: 'obligaciones',
      codigoNorma: 'ENS · mp.info.1',
      dominioMostrado: domReal,
      severidad: 'baja',
      titulo: `${todosExternos.length} formulario(s) con datos personales remiten a un dominio externo`,
      subtituloNorma: 'RGPD / ENS (mp.info.1) · transparencia en el destinatario de los datos',
      queEs: `Un formulario con campos personales apunta a un dominio distinto al del ayuntamiento (${[...new Set(todosExternos.map((f) => f.host_destino))].join(', ')}).`,
      porQueImporta: 'Conviene verificar que existe contrato de encargado de tratamiento y que se informa al vecino antes de enviar sus datos a un tercero.',
      laNorma: 'Art. 28 RGPD y medida mp.info.1 del ENS.',
      pruebaTitulo: `Formularios con destino externo: ${[...new Set(todosExternos.map((f) => f.host_destino))].join(', ')}`,
      pruebaContexto: `Inspección pasiva del DOM el ${fecha}.`,
      capturaLiteral: todosExternos.map((f) => `[${f.origen}] ${f.method} -> ${f.action}`).join('\n'),
      compruebaloTu: `Revisa con F12 el atributo "action" del formulario de suscripción o contacto.`,
      comoSeArregla: 'Asegurar que el dominio externo corresponde a un proveedor contratado conforme al RGPD e incluir la cláusula informativa de protección de datos.',
      asiQuedaBien: 'El ciudadano conoce claramente qué proveedor gestiona sus datos y bajo qué garantías.',
      dondeSeToca: `Formularios de suscripción/contacto de ${domReal}.`,
      esfuerzoPrioridad: 'Prioridad baja · Revisión documental/jurídica.',
      loQueNoDice: 'El destino externo puede ser completamente legítimo (por ejemplo, la plataforma de Sede Electrónica o un boletín oficial contratado).'
    });
  }

  if (formsPortada && todosHttp.length === 0 && todosGetSens.length === 0 && todosExternos.length === 0) {
    const totalForms = (formsPortada.total || 0) + (formsSede?.total || 0);
    lista.push({
      id: 'formularios_ok',
      panel: 'obligaciones',
      codigoNorma: 'ENS · mp.s.2',
      dominioMostrado: domReal,
      severidad: 'ok',
      titulo: `Formularios revisados sin envíos inseguros (${totalForms} inspeccionado${totalForms === 1 ? '' : 's'})`,
      subtituloNorma: 'ENS (mp.s.2 y mp.com.2) · revisión pasiva de <form> correcta',
      queEs: `No se observaron formularios apuntando a http:// ni envíos GET con campos sensibles entre los ${totalForms} formularios detectados.`,
      porQueImporta: 'Garantiza que los formularios básicos de entrada no exponen información del vecino en texto claro o en la URL.',
      laNorma: 'Medidas mp.s.2 y mp.com.2 del ENS.',
      pruebaTitulo: `${totalForms} elemento(s) <form> analizados sin incidencias`,
      pruebaContexto: `Inspección pasiva Playwright el ${fecha}.`,
      capturaLiteral: `Portada: ${formsPortada.total || 0} formularios · Sede: ${formsSede?.total || 0} formularios · Incidencias: 0`,
      compruebaloTu: `Revisa los elementos <form> en F12 -> Elementos.`,
      comoSeArregla: 'No requiere intervención.',
      asiQuedaBien: 'Formularios configurados sobre HTTPS y sin fugas en URL.',
      dondeSeToca: 'No requiere intervención.',
      esfuerzoPrioridad: 'Sin acción requerida.',
      loQueNoDice: 'No prueba formularios situados dentro de páginas internas ni trámites autenticados.'
    });
  }

  if (obligaciones) {
    const tr = obligaciones.transparencia || {};
    lista.push({
      id: tr.http_ok ? 'transparencia_ok' : 'transparencia_no_localizado',
      panel: 'obligaciones',
      codigoNorma: 'Ley 19/2013',
      dominioMostrado: domReal,
      severidad: tr.http_ok ? 'ok' : 'baja',
      titulo: tr.http_ok
        ? 'Enlace al Portal de Transparencia localizado y operativo'
        : 'No consta enlace directo operativo al Portal de Transparencia en la portada',
      subtituloNorma: 'Ley 19/2013 de Transparencia, Acceso a la Información Pública y Buen Gobierno',
      queEs: tr.http_ok
        ? `La portada enlaza de forma visible a ${tr.url} (HTTP ${tr.http_status}).`
        : tr.encontrado
          ? `Se encontró el enlace ${tr.url}, pero devolvió error HTTP ${tr.http_status || 'de conexión'}.`
          : `En el rastreo automático de enlaces de portada no apareció un enlace etiquetado como "Transparencia" o "Portal de Transparencia".`,
      porQueImporta: 'El acceso directo al Portal de Transparencia permite a la ciudadanía consultar presupuestos, contratos, subvenciones y retribuciones municipales.',
      laNorma: 'Ley 19/2013 de Transparencia y Ley del Principado de Asturias 8/2018 de Transparencia, Buen Gobierno y Grupos de Interés.',
      pruebaTitulo: tr.http_ok ? `HTTP ${tr.http_status} en ${tr.url}` : (tr.encontrado ? `Error en ${tr.url}` : 'Enlace no observado en portada'),
      pruebaContexto: `Verificación automática de portada el ${fecha}.`,
      capturaLiteral: tr.encontrado ? `URL: ${tr.url}\nHTTP Status: ${tr.http_status || 'Error'}` : 'Buscado en <a> de portada: "transparencia" -> No encontrado',
      compruebaloTu: `Entra en https://${domReal} y comprueba si existe un acceso visible al Portal de Transparencia.`,
      comoSeArregla: tr.http_ok ? 'No requiere intervención.' : 'Publicar un enlace claro y operativo al Portal de Transparencia en el menú principal o pie de página.',
      asiQuedaBien: 'Acceso directo y operativo en un clic desde la portada.',
      dondeSeToca: `Menú o pie de página de ${domReal}.`,
      esfuerzoPrioridad: tr.http_ok ? 'Sin acción requerida.' : 'Informativo / Prioridad baja · No resta puntos en el índice técnico.',
      loQueNoDice: 'Que no conste el enlace en portada no prueba que el concejo carezca de portal de transparencia (puede alojarse en la Sede o enlazarse mediante imagen sin texto alternativo).'
    });

    const ce = obligaciones.canal_etico || {};
    lista.push({
      id: ce.http_ok ? 'canal_etico_ok' : 'canal_etico_no_localizado',
      panel: 'obligaciones',
      codigoNorma: 'Ley 2/2023',
      dominioMostrado: domReal,
      severidad: ce.http_ok ? 'ok' : 'info',
      titulo: ce.http_ok
        ? 'Canal Interno de Información / Canal Ético localizado y operativo'
        : 'No consta enlace visible en portada al Canal Interno de Información / Canal Ético',
      subtituloNorma: 'Ley 2/2023 reguladora de la protección de las personas informantes',
      queEs: ce.http_ok
        ? `Se localizó el enlace ${ce.url} respondiendo correctamente (HTTP ${ce.http_status}).`
        : ce.encontrado
          ? `Se encontró el enlace ${ce.url}, pero devolvió error HTTP ${ce.http_status || 'de conexión'}.`
          : `No se observó en la portada un enlace etiquetado como "Canal Ético", "Canal Interno de Información", "Canal Antifraude" o "Canal de Denuncias".`,
      porQueImporta: 'La Ley 2/2023 establece que todas las entidades del sector público (incluidos municipios, pudiendo los de menos de 10.000 hab. compartir medios) deben disponer de un Sistema Interno de Información accesible desde su web.',
      laNorma: 'Artículos 13 y 25 de la Ley 2/2023, de 20 de febrero, de protección del informante.',
      pruebaTitulo: ce.http_ok ? `HTTP ${ce.http_status} en ${ce.url}` : (ce.encontrado ? `Error en ${ce.url}` : 'Enlace no observado en portada'),
      pruebaContexto: `Verificación automática de portada el ${fecha}.`,
      capturaLiteral: ce.encontrado ? `URL: ${ce.url}\nHTTP Status: ${ce.http_status || 'Error'}` : 'Buscado en <a> de portada: "canal etico / canal interno / denuncias / antifraude" -> No encontrado',
      compruebaloTu: `Revisa la portada y la Sede Electrónica de https://${domReal} para comprobar dónde está publicado el Canal Interno de Información.`,
      comoSeArregla: ce.http_ok ? 'No requiere intervención.' : 'Enlazar de forma visible en la página de inicio la sección del Sistema Interno de Información (propio o compartido con el Principado/mancomunidad).',
      asiQuedaBien: 'Sección diferenciada y fácilmente identificable desde la página de inicio conforme al art. 25 de la Ley 2/2023.',
      dondeSeToca: `Portada institucional de ${domReal}.`,
      esfuerzoPrioridad: ce.http_ok ? 'Sin acción requerida.' : 'Informativo · No penaliza la puntuación técnica (muchos concejos lo alojan dentro de su Sede Electrónica).',
      loQueNoDice: 'Que no se localice en portada no implica que el municipio no disponga de canal en su Sede Electrónica o a través de un servicio supramunicipal.'
    });
  }

  if (subdominios && subdominios.disponible) {
    lista.push({
      id: 'subdominios_crtsh',
      panel: 'obligaciones',
      codigoNorma: 'ENS · op.exp.1',
      dominioMostrado: domReal,
      severidad: 'info',
      titulo: `Superficie pública observada en Certificate Transparency: ${subdominios.total} subdominio(s)`,
      subtituloNorma: 'ENS (op.exp.1 · inventario de activos) · consulta pasiva a crt.sh (no penaliza)',
      queEs: subdominios.total > 0
        ? `Los registros públicos de certificados SSL (crt.sh) listan ${subdominios.total} subdominio(s) histórico(s) o activo(s) bajo ${domReal}.`
        : `No figuran subdominios adicionales en los registros públicos de Certificate Transparency para ${domReal}.`,
      porQueImporta: 'Mantener un inventario actualizado de subdominios evita dejar en línea portales antiguos (turismo, empleo, campañas) con software desactualizado o certificados caducados.',
      laNorma: 'Medida op.exp.1 del Esquema Nacional de Seguridad (inventario de activos).',
      pruebaTitulo: `${subdominios.total} subdominio(s) listados en crt.sh para *.${domReal}`,
      pruebaContexto: `Consulta 100 % pasiva al registro público Certificate Transparency (crt.sh) el ${fecha}.`,
      capturaLiteral: subdominios.lista?.length
        ? subdominios.lista.join('\n') + (subdominios.total > subdominios.lista.length ? `\n... (+${subdominios.total - subdominios.lista.length} más)` : '')
        : '(ningún subdominio adicional listado)',
      compruebaloTu: `Abre https://crt.sh/?q=%25.${domReal} en tu navegador.`,
      comoSeArregla: 'Revisar periódicamente el inventario de subdominios para retirar registros DNS de proyectos finalizados y aplicar el mismo estándar de seguridad a los que sigan activos.',
      asiQuedaBien: 'Solo permanecen publicados los subdominios mantenidos activamente.',
      dondeSeToca: `Inventario de sistemas y zona DNS de ${domReal}.`,
      esfuerzoPrioridad: 'Informativo · Ayuda al control de inventario (op.exp.1).',
      loQueNoDice: 'Certificate Transparency incluye también subdominios antiguos que ya fueron dados de baja en DNS; no se escanean activamente.'
    });
  }

  return lista;
}

export function generarTextoInstancia(ayto) {
  const hallazgos = generarHallazgos(ayto).filter((h) => h.severidad !== 'ok' && h.severidad !== 'info');
  const domReal = ayto.dominio_real || ayto.dominio;

  const listado = hallazgos.length
    ? hallazgos
        .map((h, i) => `${i + 1}. [${h.severidad.toUpperCase()}${h.codigoNorma ? ` · ${h.codigoNorma}` : ''}] ${h.titulo}.\n   - Evidencia pública: ${h.pruebaTitulo}.\n   - Marco de referencia: ${h.laNorma}`)
        .join('\n\n')
    : 'No se han detectado incidencias reseñables en las comprobaciones automáticas actuales.';

  return `ASUNTO: Solicitud de revisión y mejora de seguridad, privacidad y accesibilidad del portal municipal (${domReal})

EXPONE:

Que en ejercicio del derecho de participación ciudadana y al amparo de la Ley 39/2015, de 1 de octubre, del Procedimiento Administrativo Común de las Administraciones Públicas, se pone en conocimiento de este Ayuntamiento una serie de observaciones técnicas detectadas mediante comprobaciones exclusivamente públicas y no intrusivas (OSINT) sobre el portal institucional (${domReal})${ayto.sede?.detectada ? ` y su Sede Electrónica (${ayto.sede.dominio})` : ''}, con fecha ${ayto.fecha}:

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
  nuevaLinea(`Fecha de captura: ${ayto.fecha} | Índice técnico de madurez: ${ayto.score}/100 (${nivelMadurez(ayto.score).texto})`, 9.5, false, 15, 4);
  doc.line(15, y - 2, 195, y - 2);
  y += 3;

  nuevaLinea('1. QUÉ SE HA ANALIZADO (ALCANCE OSINT PASIVO)', 11, true, 15, 2.5);
  [
    '• Correo institucional y DNS: SPF, DMARC, DNSSEC, IPv6, CAA y MTA-STS (ENS mp.s.1 / mp.com.3).',
    '• Privacidad y cookies: rastreadores previos, banderas de sesión y prueba real del botón "Rechazar" (ENS mp.info.1).',
    '• Cabeceras defensivas HTTP del portal: HSTS, CSP, anti-clickjacking, NoSniff y fugas de versión (ENS mp.s.2 / mp.com.2).',
    '• Sede Electrónica: localización, cifrado SSL, cabeceras HTTP y privacidad en trámites.',
    '• Accesibilidad: Google Lighthouse móvil y Declaración de Accesibilidad obligatoria (RD 1112/2018).',
    '• Cifrado HTTPS/TLS 1.0-1.1, librerías JS, security.txt, formularios (<form>), Transparencia, Canal Ético y crt.sh.'
  ].forEach((item) => nuevaLinea(item, 9, false, 18, 1.5));
  y += 3;

  nuevaLinea(`2. OBSERVACIONES DETECTADAS (${hallazgos.length} HALLAZGO${hallazgos.length === 1 ? '' : 'S'})`, 11, true, 15, 2.5);
  if (hallazgos.length === 0) {
    nuevaLinea('No se han observado incidencias prioritarias en las comprobaciones automáticas realizadas.', 9.5, false, 18, 4);
  } else {
    hallazgos.forEach((h, i) => {
      const tagNorma = h.codigoNorma ? ` · ${h.codigoNorma}` : '';
      nuevaLinea(`${i + 1}. [${h.severidad.toUpperCase()}${tagNorma}] ${h.titulo}`, 9.5, true, 18, 1);
      nuevaLinea(`Evidencia (${h.dominioMostrado || ayto.dominio_real || ayto.dominio}): ${h.pruebaTitulo}.`, 8.8, false, 22, 3);
    });
    y += 2;

    nuevaLinea('3. IMPACTO Y MARCO NORMATIVO DE REFERENCIA', 11, true, 15, 2.5);
    hallazgos.forEach((h, i) => {
      nuevaLinea(`${i + 1}. ${h.titulo}`, 9.5, true, 18, 1);
      nuevaLinea(`Impacto: ${h.porQueImporta}`, 8.8, false, 22, 1);
      nuevaLinea(`Referencia: ${h.laNorma}`, 8.8, false, 22, 3);
    });
  }

  doc.save(`Informe_${ayto.municipio.replace(/\s+/g, '_')}.pdf`);
}
