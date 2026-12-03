import os
import json
import re
import ssl
import socket
import time
import unicodedata
from datetime import datetime
from urllib.parse import urlparse
import requests
import dns.resolver
from playwright.sync_api import sync_playwright

# Opcional: pega aquí tu API Key gratuita de Google PageSpeed Insights
PAGESPEED_API_KEY = os.getenv("PAGESPEED_API_KEY", "")
USAR_PAGESPEED = True

CONCEJOS = [
    ("Allande", "allande.es"), ("Aller", "aller.es"), ("Amieva", "amieva.es"),
    ("Avilés", "aviles.es"), ("Belmonte de Miranda", "belmontedemiranda.es"), ("Bimenes", "bimenes.es"),
    ("Boal", "boal.es"), ("Cabrales", "cabrales.es"), ("Cabranes", "cabranes.es"),
    ("Candamo", "candamo.es"), ("Cangas del Narcea", "ayto-cnarcea.es"), ("Cangas de Onís", "cangasdeonis.es"),
    ("Caravia", "caravia.es"), ("Carreño", "ayto-carreno.es"), ("Caso", "ayto-caso.es"),
    ("Castrillón", "ayto-castrillon.es"), ("Castropol", "castropol.es"), ("Coaña", "ayuntamientodecoana.com"),
    ("Colunga", "colunga.es"), ("Corvera de Asturias", "corvera.es"), ("Cudillero", "cudillero.es"),
    ("Degaña", "degana.es"), ("El Franco", "elfranco.es"), ("Gijón", "gijon.es"),
    ("Gozón", "ayto-gozon.org"), ("Grado", "ayto-grado.es"), ("Grandas de Salime", "grandasdesalime.es"),
    ("Ibias", "ibias.es"), ("Illano", "illano.es"), ("Illas", "illas.es"),
    ("Langreo", "langreo.as"), ("Las Regueras", "lasregueras.es"), ("Laviana", "ayto-laviana.es"),
    ("Lena", "aytolena.es"), ("Llanera", "llanera.es"), ("Llanes", "ayuntamientodellanes.com"),
    ("Mieres", "mieres.es"), ("Morcín", "morcin.es"), ("Muros de Nalón", "murosdenalon.es"),
    ("Nava", "ayto-nava.es"), ("Navia", "ayto-navia.es"), ("Noreña", "aytonorena.es"),
    ("Onís", "onis.es"), ("Oviedo", "oviedo.es"), ("Parres", "ayto-parres.es"),
    ("Peñamellera Alta", "aytopenamelleraalta.es"), ("Peñamellera Baja", "aytopbaja.es"), ("Pesoz", "pesoz.es"),
    ("Piloña", "ayto-pilona.es"), ("Ponga", "ponga.es"), ("Pravia", "pravia.es"),
    ("Proaza", "proaza.es"), ("Quirós", "quiros.es"), ("Ribadedeva", "ribadedeva.es"),
    ("Ribadesella", "ayto-ribadesella.es"), ("Ribera de Arriba", "ayto-riberadearriba.es"), ("Riosa", "ayuntamientoderiosa.com"),
    ("Salas", "ayto-salas.es"), ("San Martín de Oscos", "sanmartindeoscos.es"), ("San Martín del Rey Aurelio", "smra.org"),
    ("San Tirso de Abres", "santirsodeabres.es"), ("Santa Eulalia de Oscos", "santaeulaliadeoscos.es"), ("Santo Adriano", "santoadriano.org"),
    ("Sariego", "sariego.org"), ("Siero", "ayto-siero.es"), ("Sobrescobio", "ayto-sobrescobio.es"),
    ("Somiedo", "somiedo.es"), ("Soto del Barco", "sotodelbarco.com"), ("Tapia de Casariego", "tapiadecasariego.es"),
    ("Taramundi", "taramundi.es"), ("Teverga", "aytoteverga.org"), ("Tineo", "tineo.es"),
    ("Valdés", "valdes.es"), ("Vegadeo", "vegadeo.es"), ("Villanueva de Oscos", "villanuevadeoscos.es"),
    ("Villaviciosa", "villaviciosa.es"), ("Villayón", "villayon.es"), ("Yernes y Tameza", "yernesytameza.es")
]

TRACKERS_CONOCIDOS = [
    ("google-analytics.com", "Google Analytics", "Google LLC", "Analítica de visitas y comportamiento"),
    ("analytics.google.com", "Google Analytics 4", "Google LLC", "Analítica de visitas y comportamiento"),
    ("googletagmanager.com", "Google Tag Manager", "Google LLC", "Gestor de etiquetas y scripts de terceros"),
    ("doubleclick.net", "Google DoubleClick", "Google LLC", "Publicidad y seguimiento entre webs"),
    ("googlesyndication.com", "Google Ads", "Google LLC", "Red publicitaria"),
    ("connect.facebook.net", "Meta Pixel", "Meta Platforms", "Rastreo publicitario y perfiles sociales"),
    ("fbevents.js", "Meta Pixel", "Meta Platforms", "Rastreo publicitario y perfiles sociales"),
    ("hotjar.com", "Hotjar", "Hotjar Ltd.", "Mapas de calor y grabación de sesiones"),
    ("clarity.ms", "Microsoft Clarity", "Microsoft", "Analítica de comportamiento y grabaciones"),
    ("youtube.com/iframe_api", "YouTube Embed", "Google LLC", "Reproductor externo que suele fijar cookies"),
    ("matomo", "Matomo", "Propio / Tercero", "Analítica web"),
]

NOMBRES_SESION = ("jsessionid", "phpsessid", "asp.net_sessionid", "aspsessionid", "sessionid", "sid", "lfr_session_state")

# Dominios estatales o autonómicos que NO son la sede propia del ayuntamiento
EXCLUIR_SEDES = (
    "agenciatributaria", "seg-social", "sepe.gob", "dgt.gob", "mjusticia",
    "catastro", "administracion.gob", "clave.gob", "fnmt.es", "policia.es",
    "asturias.es", "tributosdelprincipado", "boe.es", "bopa", "gob.es/es"
)

def normalizar(texto):
    t = unicodedata.normalize("NFKD", texto or "").encode("ascii", "ignore").decode("ascii")
    return t.lower().strip()

def detectar_plataforma_sede(host, dominio_ayto):
    h = host.lower()
    if "sedelectronica.es" in h:
        return "esPublico Gestiona"
    if "sedipualba.es" in h:
        return "Sedipualba"
    if "eadministracion.es" in h:
        return "Audifilm / eAdministración"
    if h.endswith(dominio_ayto.lower()):
        return "Dominio propio del Ayuntamiento"
    return "Proveedor externo"

def buscar_sede_en_enlaces(enlaces, dominio_ayto):
    """Puntúa todos los enlaces de la portada para localizar la Sede Electrónica real."""
    mejor_url = None
    mejor_score = 0

    for item in enlaces:
        href = (item.get("href") or "").strip()
        if not href.startswith(("http://", "https://")) or href.lower().endswith(".pdf"):
            continue

        parsed = urlparse(href)
        host = parsed.netloc.lower().split(":")[0]
        if not host or any(ex in host for ex in EXCLUIR_SEDES):
            continue

        texto = normalizar(item.get("texto"))
        href_norm = normalizar(href)
        score = 0

        # Plataformas comerciales conocidas de sedes electrónicas municipales
        if any(p in host for p in ("sedelectronica.es", "sedipualba.es", "eadministracion.es")):
            score += 110
        # Subdominios clásicos de sede
        if host.startswith(("sede.", "sedeelectronica.", "oficinavirtual.", "carpetaciudadana.")):
            score += 95
        # Texto del enlace o atributo alt de la imagen del banner
        if "sede electronica" in texto:
            score += 75
        elif "sede" in texto and ("sede" in host or "tramit" in href_norm or "oficina" in host):
            score += 45
        elif "registro electronico" in texto or "carpeta ciudadana" in texto:
            score += 35

        # Si apunta al mismo dominio principal (ej. una página informativa /sede-electronica),
        # le restamos prioridad frente a un subdominio/plataforma real de sede
        if host in (dominio_ayto, f"www.{dominio_ayto}"):
            score -= 35

        if score > mejor_score:
            mejor_score = score
            mejor_url = href

    # Solo devolvemos el enlace si tiene una confianza sólida
    return mejor_url if mejor_score >= 60 else None

def analizar_set_cookie(valor_raw):
    partes = [p.strip() for p in valor_raw.split(";") if p.strip()]
    if not partes or "=" not in partes[0]:
        return None
    nombre = partes[0].split("=", 1)[0].strip()
    atributos = partes[1:]
    atributos_str = "; ".join(atributos) if atributos else "(sin atributos)"
    atrib_low = atributos_str.lower()
    es_sesion = any(n in nombre.lower() for n in NOMBRES_SESION) or "session" in nombre.lower()
    return {
        "nombre": nombre,
        "es_sesion": es_sesion,
        "atributos_raw": atributos_str,
        "tiene_samesite": "samesite=" in atrib_low,
        "tiene_secure": "secure" in [a.lower() for a in atributos],
        "tiene_httponly": "httponly" in [a.lower() for a in atributos],
    }

def clasificar_cookie(cookie, dominio_base):
    nombre = cookie["name"]
    dom = cookie["domain"].lstrip(".")
    es_propia = dom.endswith(dominio_base)

    if nombre.startswith(("_ga", "_gid", "_gat", "_gcl")):
        return {"nombre": nombre, "dominio": dom, "gestor": "Google Analytics / Ads", "tipo": "Analítica / Tercero"}
    if nombre.startswith(("_fbp", "_fbc")):
        return {"nombre": nombre, "dominio": dom, "gestor": "Meta (Facebook)", "tipo": "Publicidad / Tercero"}
    if nombre.startswith(("_pk_", "MATOMO")):
        return {"nombre": nombre, "dominio": dom, "gestor": "Matomo", "tipo": "Analítica"}
    if any(n in nombre.lower() for n in NOMBRES_SESION) or "session" in nombre.lower() or "csrf" in nombre.lower() or "xsrf" in nombre.lower() or nombre.upper() in ("COOKIE_SUPPORT", "GUEST_LANGUAGE_ID"):
        return {"nombre": nombre, "dominio": dom, "gestor": f"Ayuntamiento ({dom})", "tipo": "Técnica / Sesión"}
    if "cookie" in nombre.lower() or "consent" in nombre.lower() or "gdpr" in nombre.lower():
        return {"nombre": nombre, "dominio": dom, "gestor": f"Ayuntamiento ({dom})", "tipo": "Preferencia de cookies"}

    return {
        "nombre": nombre,
        "dominio": dom,
        "gestor": f"Ayuntamiento ({dom})" if es_propia else f"Externo ({dom})",
        "tipo": "Propia (revisar finalidad)" if es_propia else "Terceros"
    }

def evaluar_libreria(src):
    s_low = src.lower()
    m = re.search(r"(\d+)\.(\d+)(?:\.(\d+))?", s_low)
    version = f"{m.group(1)}.{m.group(2)}" + (f".{m.group(3)}" if m.group(3) else "") if m else "desconocida"
    major = int(m.group(1)) if m else None
    minor = int(m.group(2)) if m else None

    if "jquery" in s_low:
        if major is None:
            return {"nombre": "jQuery", "version": "desconocida", "src": src, "estado": "informativo", "detalle": "No indica la versión en la ruta; requiere comprobación manual."}
        if major < 3 or (major == 3 and minor < 5):
            return {"nombre": "jQuery", "version": version, "src": src, "estado": "critico", "detalle": f"Versión antigua ({version}). Las versiones anteriores a 3.5.0 tienen fallos XSS conocidos."}
        return {"nombre": "jQuery", "version": version, "src": src, "estado": "ok", "detalle": f"Versión moderna ({version}) con parches de seguridad de la rama 3.5+."}

    if "bootstrap" in s_low:
        if major is None:
            return {"nombre": "Bootstrap", "version": "desconocida", "src": src, "estado": "informativo", "detalle": "No indica la versión en la ruta."}
        if major <= 3:
            return {"nombre": "Bootstrap", "version": version, "src": src, "estado": "critico", "detalle": f"Versión obsoleta ({version}). Sin soporte oficial desde 2019 y vulnerable a XSS."}
        if major == 4:
            return {"nombre": "Bootstrap", "version": version, "src": src, "estado": "mejorable", "detalle": f"Rama 4 ({version}) fuera de soporte oficial desde 2023. Recomendable migrar a v5."}
        return {"nombre": "Bootstrap", "version": version, "src": src, "estado": "ok", "detalle": f"Versión moderna ({version}) con soporte activo."}
    return None

def auditar_dns(dominio):
    spf, dmarc = None, None
    try:
        for r in dns.resolver.resolve(dominio, "TXT"):
            if "v=spf1" in r.to_text():
                spf = r.to_text().strip('"')
    except Exception:
        pass
    try:
        for r in dns.resolver.resolve(f"_dmarc.{dominio}", "TXT"):
            if "v=DMARC1" in r.to_text():
                dmarc = r.to_text().strip('"')
    except Exception:
        pass

    politica_dmarc = "ninguna"
    if dmarc:
        if "p=reject" in dmarc: politica_dmarc = "reject"
        elif "p=quarantine" in dmarc: politica_dmarc = "quarantine"
        elif "p=none" in dmarc: politica_dmarc = "none"

    if spf and politica_dmarc in ("reject", "quarantine"):
        estado = "ok"
    elif spf or dmarc:
        estado = "mejorable"
    else:
        estado = "critico"

    return {"spf": spf, "dmarc": dmarc, "politica_dmarc": politica_dmarc, "estado": estado}

def auditar_ssl(dominio):
    ctx = ssl.create_default_context()
    try:
        with socket.create_connection((dominio, 443), timeout=5) as sock:
            with ctx.wrap_socket(sock, server_hostname=dominio) as ssock:
                cert = ssock.getpeercert()
                exp = datetime.strptime(cert["notAfter"], "%b %d %H:%M:%S %Y %Z")
                dias = (exp - datetime.utcnow()).days
                emisor = dict(x[0] for x in cert.get("issuer", [])).get("organizationName", "Desconocido")
                return {
                    "valido": True,
                    "dias_restantes": dias,
                    "caduca": exp.strftime("%Y-%m-%d"),
                    "emisor": emisor,
                    "estado": "ok" if dias > 30 else "mejorable"
                }
    except Exception as e:
        return {"valido": False, "dias_restantes": None, "caduca": None, "emisor": None, "error": str(e), "estado": "critico"}

def auditar_sede(dominio, municipio, url_en_portada=None):
    # Fase 1: si encontramos el enlace real en la portada del ayuntamiento
    if url_en_portada:
        host = urlparse(url_en_portada).netloc.lower().split(":")[0]
        ssl_sede = auditar_ssl(host)
        return {
            "dominio": host,
            "url": url_en_portada,
            "plataforma": detectar_plataforma_sede(host, dominio),
            "origen": "Enlace detectado en la portada",
            "detectada": True,
            "ssl": ssl_sede,
            "estado": ssl_sede["estado"]
        }

    # Fase 2 (Plan B): probar patrones estándar si no apareció un enlace claro
    slug = re.sub(r"[^a-z0-9]", "", normalizar(municipio))
    candidatos = [
        (f"sede.{dominio}", False),
        (f"sedeelectronica.{dominio}", False),
        (f"{slug}.sedelectronica.es", True),  # Requiere verificar HTTP 200 (evita falsos positivos wildcard)
    ]

    for cand, validar_http in candidatos:
        ssl_sede = auditar_ssl(cand)
        if not ssl_sede["valido"]:
            continue
        if validar_http:
            try:
                r = requests.get(f"https://{cand}", timeout=6, allow_redirects=True)
                if r.status_code != 200 or cand not in r.url.lower():
                    continue
            except Exception:
                continue
        return {
            "dominio": cand,
            "url": f"https://{cand}",
            "plataforma": detectar_plataforma_sede(cand, dominio),
            "origen": "Detección automática por patrón",
            "detectada": True,
            "ssl": ssl_sede,
            "estado": ssl_sede["estado"]
        }

    return {
        "dominio": f"sede.{dominio}",
        "url": None,
        "plataforma": None,
        "origen": "No localizada",
        "detectada": False,
        "ssl": None,
        "estado": "mejorable"
    }

def auditar_pagespeed(dominio):
    if not USAR_PAGESPEED:
        return {"rendimiento": None, "accesibilidad": None, "estado": "sin_datos"}
    try:
        api = f"https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=https://{dominio}&strategy=mobile&category=performance&category=accessibility"
        if PAGESPEED_API_KEY:
            api += f"&key={PAGESPEED_API_KEY}"
        r = requests.get(api, timeout=25)
        if r.status_code == 200:
            cats = r.json().get("lighthouseResult", {}).get("categories", {})
            perf = int((cats.get("performance", {}).get("score") or 0) * 100)
            acc = int((cats.get("accessibility", {}).get("score") or 0) * 100)
            estado = "ok" if acc >= 85 and perf >= 50 else ("mejorable" if acc >= 65 else "critico")
            return {"rendimiento": perf, "accesibilidad": acc, "estado": estado}
    except Exception:
        pass
    return {"rendimiento": None, "accesibilidad": None, "estado": "sin_datos"}

def auditar_web_playwright(browser, dominio):
    url = f"https://{dominio}"
    trackers_dict = {}
    librerias = []
    cabeceras = {"hsts": False, "csp": False, "x_frame": False, "x_content_type": False}
    cabeceras_raw = {}
    set_cookies_raw = {}
    cookies_detalladas = []
    url_final = url
    sede_en_portada = None

    context = browser.new_context(ignore_https_errors=True)
    page = context.new_page()

    def capturar_peticion(req):
        u = req.url.lower()
        for patron, nombre, empresa, finalidad in TRACKERS_CONOCIDOS:
            if patron in u:
                clave = f"{nombre}|{u.split('?')[0]}"
                if clave not in trackers_dict:
                    trackers_dict[clave] = {
                        "nombre": nombre,
                        "empresa": empresa,
                        "finalidad": finalidad,
                        "url": u.split("?")[0]
                    }

    def capturar_respuesta(res):
        try:
            if dominio in res.url.lower():
                for h in res.headers_array():
                    if h["name"].lower() == "set-cookie":
                        parsed = analizar_set_cookie(h["value"])
                        if parsed and parsed["nombre"] not in set_cookies_raw:
                            set_cookies_raw[parsed["nombre"]] = parsed
        except Exception:
            pass

    page.on("request", capturar_peticion)
    page.on("response", capturar_respuesta)

    try:
        resp = page.goto(url, timeout=15000, wait_until="domcontentloaded")
        page.wait_for_timeout(2500)
        url_final = page.url

        if resp:
            hdrs = {k.lower(): v for k, v in resp.headers.items()}
            cabeceras["hsts"] = "strict-transport-security" in hdrs
            cabeceras["csp"] = "content-security-policy" in hdrs
            cabeceras["x_frame"] = "x-frame-options" in hdrs
            cabeceras["x_content_type"] = "x-content-type-options" in hdrs
            for k in ("strict-transport-security", "content-security-policy", "x-frame-options", "x-content-type-options", "server"):
                if k in hdrs:
                    cabeceras_raw[k] = hdrs[k]

        # Extraer todos los enlaces (texto + title + alt de imágenes) para encontrar la Sede Electrónica
        enlaces = page.eval_on_selector_all(
            "a[href]",
            """els => els.map(e => ({
                href: e.href || '',
                texto: [
                    e.innerText || '',
                    e.getAttribute('title') || '',
                    e.getAttribute('aria-label') || '',
                    e.querySelector('img')?.getAttribute('alt') || ''
                ].join(' ').trim()
            }))"""
        )
        sede_en_portada = buscar_sede_en_enlaces(enlaces, dominio)

        for c in context.cookies():
            cookies_detalladas.append(clasificar_cookie(c, dominio))

        srcs = page.eval_on_selector_all("script[src]", "els => els.map(e => e.src)")
        vistos = set()
        for src in srcs:
            if src not in vistos:
                vistos.add(src)
                ev = evaluar_libreria(src)
                if ev:
                    librerias.append(ev)

        num_cabeceras = sum(cabeceras.values())
        estado_cab = "ok" if num_cabeceras == 4 else ("mejorable" if num_cabeceras >= 2 else "critico")

        cookies_invasivas = [c for c in cookies_detalladas if "Técnica" not in c["tipo"] and "Preferencia" not in c["tipo"]]
        sesion_sin_flags = any(
            c["es_sesion"] and (not c["tiene_samesite"] or not c["tiene_secure"] or not c["tiene_httponly"])
            for c in set_cookies_raw.values()
        )
        if trackers_dict or any("Tercero" in c["tipo"] for c in cookies_detalladas):
            estado_priv = "critico"
        elif cookies_invasivas or sesion_sin_flags:
            estado_priv = "mejorable"
        else:
            estado_priv = "ok"

        if any(l["estado"] == "critico" for l in librerias):
            estado_cod = "critico"
        elif any(l["estado"] == "mejorable" for l in librerias):
            estado_cod = "mejorable"
        else:
            estado_cod = "ok"

        return {
            "url_final": url_final,
            "sede_en_portada": sede_en_portada,
            "cookies_previas": cookies_detalladas,
            "set_cookies_raw": list(set_cookies_raw.values()),
            "trackers": list(trackers_dict.values()),
            "librerias": librerias,
            "cabeceras": cabeceras,
            "cabeceras_raw": cabeceras_raw,
            "estado_cabeceras": estado_cab,
            "estado_privacidad": estado_priv,
            "estado_codigo": estado_cod,
            "accesible": True
        }
    except Exception as e:
        return {
            "url_final": url, "sede_en_portada": None, "cookies_previas": [], "set_cookies_raw": [],
            "trackers": [], "librerias": [], "cabeceras": cabeceras, "cabeceras_raw": {},
            "estado_cabeceras": "critico", "estado_privacidad": "critico", "estado_codigo": "critico",
            "accesible": False, "error": str(e)
        }
    finally:
        context.close()

def ejecutar_ranking():
    resultados = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for idx, (municipio, dominio) in enumerate(CONCEJOS, 1):
            print(f"[{idx}/{len(CONCEJOS)}] Auditando {municipio} ({dominio})...")
            dns_res = auditar_dns(dominio)
            ssl_res = auditar_ssl(dominio)
            web_res = auditar_web_playwright(browser, dominio)
            sede_res = auditar_sede(dominio, municipio, web_res.get("sede_en_portada"))
            if sede_res["detectada"]:
                print(f"    -> Sede localizada: {sede_res['dominio']} ({sede_res['plataforma']})")
            ps_res = auditar_pagespeed(dominio)

            def pts(estado, maximo):
                if estado == "ok": return maximo
                if estado == "mejorable": return int(maximo * 0.5)
                if estado == "sin_datos": return maximo
                return 0

            score = (
                pts(dns_res["estado"], 20) +
                pts(ssl_res["estado"], 15) +
                pts(web_res["estado_privacidad"], 20) +
                pts(web_res["estado_cabeceras"], 15) +
                pts(web_res["estado_codigo"], 10) +
                pts(sede_res["estado"], 10) +
                pts(ps_res["estado"], 10)
            )

            resultados.append({
                "municipio": municipio,
                "dominio": dominio,
                "fecha": datetime.now().strftime("%Y-%m-%d %H:%M"),
                "score": score,
                "dns": dns_res,
                "ssl": ssl_res,
                "web": web_res,
                "sede": sede_res,
                "pagespeed": ps_res
            })
            if USAR_PAGESPEED and not PAGESPEED_API_KEY:
                time.sleep(1.5)
        browser.close()

    resultados.sort(key=lambda x: x["score"], reverse=True)
    with open("ranking_asturias.json", "w", encoding="utf-8") as f:
        json.dump(resultados, f, indent=2, ensure_ascii=False)
    print("\n¡Listo! ranking_asturias.json actualizado con detección automática de sedes.")

if __name__ == "__main__":
    ejecutar_ranking()
