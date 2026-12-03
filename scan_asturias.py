import os
import json
import re
import ssl
import socket
import time
import unicodedata
from datetime import datetime, timezone
from urllib.parse import urlparse
import requests
import dns.resolver
from playwright.sync_api import sync_playwright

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

ALIAS_TOPONIMOS = {
    "xixon": "gijon", "llangreu": "langreo", "llena": "lena", "ayer": "aller",
    "grau": "grado", "tineu": "tineo", "cuideiru": "cudillero", "llaviana": "laviana",
    "samartin del rei aurelio": "san martin del rey aurelio", "cangues donis": "cangas de onis",
    "les regueres": "las regueras", "el francu": "el franco", "franco": "el franco",
    "regueras": "las regueras", "santalla dozcos": "santa eulalia de oscos",
    "samartin dozcos": "san martin de oscos", "vilanova dozcos": "villanueva de oscos",
    "santirso dabres": "san tirso de abres", "sotul barcu": "soto del barco",
    "muros": "muros de nalon", "belmonte": "belmonte de miranda", "corvera": "corvera de asturias",
    "ribeseya": "ribadesella", "la ribera": "ribera de arriba", "uvieu": "oviedo",
    "casu": "caso", "sobrescobiu": "sobrescobio", "teberga": "teverga",
    "carreno": "carreno", "castrillon": "castrillon", "gozon": "gozon",
    "morcin": "morcin", "quiros": "quiros", "pilona": "pilona", "coana": "coana",
    "degana": "degana", "penamellera alta": "penamellera alta", "penamellera baja": "penamellera baja",
    "villayon": "villayon", "norena": "norena", "valdes": "valdes", "onis": "onis", "aviles": "aviles"
}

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

EXCLUIR_SEDES = (
    "agenciatributaria", "seg-social", "sepe.gob", "dgt.gob", "mjusticia",
    "catastro", "administracion.gob", "clave.gob", "fnmt.es", "policia.es",
    "asturias.es", "tributosdelprincipado", "boe.es", "bopa", "gob.es/es"
)

def normalizar(texto):
    t = unicodedata.normalize("NFKD", texto or "").encode("ascii", "ignore").decode("ascii")
    t = re.sub(r"[^a-z0-9\s]", " ", t.lower())
    return re.sub(r"\s+", " ", t).strip()

def emparejar_concejo(nombre_raw):
    mapa_oficial = {normalizar(m): (m, d) for m, d in CONCEJOS}
    partes = [p.strip() for p in re.split(r"[/|]", nombre_raw or "") if p.strip()]
    candidatos = []
    for p in partes:
        if "," in p:
            izq, der = [x.strip() for x in p.split(",", 1)]
            candidatos.append(normalizar(f"{der} {izq}"))
        candidatos.append(normalizar(p))

    for c in candidatos:
        if c in mapa_oficial:
            return mapa_oficial[c]
        if c in ALIAS_TOPONIMOS and ALIAS_TOPONIMOS[c] in mapa_oficial:
            return mapa_oficial[ALIAS_TOPONIMOS[c]]
    return None

def simplificar_anillo(ring):
    if len(ring) <= 35:
        return [[round(pt[0], 4), round(pt[1], 4)] for pt in ring]
    step = max(2, len(ring) // 45)
    reducido = [[round(ring[i][0], 4), round(ring[i][1], 4)] for i in range(0, len(ring), step)]
    ultimo = [round(ring[-1][0], 4), round(ring[-1][1], 4)]
    if reducido[-1] != ultimo:
        reducido.append(ultimo)
    return reducido

def descargar_geojson_asturias(destino="web-auditor/public/asturias_concejos.geojson"):
    if os.path.exists(destino) and os.path.getsize(destino) > 10000:
        print("Mapa asturias_concejos.geojson ya existe, se reutiliza.")
        return
    try:
        print("Descargando mapa GeoJSON oficial de los 78 concejos de Asturias...")
        url = "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/georef-spain-municipio/exports/geojson?where=prov_code%3D%2233%22&limit=100"
        r = requests.get(url, timeout=30)
        if r.status_code != 200:
            print(f"Aviso: no se pudo descargar GeoJSON (HTTP {r.status_code}).")
            return
        data = r.json()
        features_limpias = []
        enlazados = 0
        for feat in data.get("features", []):
            props = feat.get("properties", {})
            nombre_raw = props.get("mun_name") or props.get("name") or ""
            match = emparejar_concejo(nombre_raw)
            geom = feat.get("geometry") or {}
            gtype = geom.get("type")
            coords = geom.get("coordinates") or []

            if gtype == "Polygon":
                coords_limpias = [simplificar_anillo(ring) for ring in coords]
            elif gtype == "MultiPolygon":
                coords_limpias = [[simplificar_anillo(ring) for ring in poly] for poly in coords]
            else:
                continue

            if match:
                enlazados += 1
                municipio, dominio = match
            else:
                municipio, dominio = nombre_raw, None

            features_limpias.append({
                "type": "Feature",
                "properties": {"municipio": municipio, "dominio": dominio},
                "geometry": {"type": gtype, "coordinates": coords_limpias}
            })

        if len(features_limpias) >= 70:
            os.makedirs(os.path.dirname(destino), exist_ok=True)
            with open(destino, "w", encoding="utf-8") as f:
                json.dump({"type": "FeatureCollection", "features": features_limpias}, f, ensure_ascii=False, separators=(",", ":"))
            print(f"Mapa guardado en {destino} ({enlazados}/{len(features_limpias)} concejos enlazados).")
    except Exception as e:
        print(f"Aviso descargando GeoJSON (el escaneo continúa): {e}")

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
        if any(p in host for p in ("sedelectronica.es", "sedipualba.es", "eadministracion.es")):
            score += 110
        if host.startswith(("sede.", "sedeelectronica.", "oficinavirtual.", "carpetaciudadana.")):
            score += 95
        if "sede electronica" in texto:
            score += 75
        elif "sede" in texto and ("sede" in host or "tramit" in href_norm or "oficina" in host):
            score += 45
        elif "registro electronico" in texto or "carpeta ciudadana" in texto:
            score += 35
        if host in (dominio_ayto, f"www.{dominio_ayto}"):
            score -= 35
        if score > mejor_score:
            mejor_score = score
            mejor_url = href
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
        return {"nombre": nombre, "dominio": dom, "gestor": f"Portal ({dom})", "tipo": "Técnica / Sesión"}
    if "cookie" in nombre.lower() or "consent" in nombre.lower() or "gdpr" in nombre.lower():
        return {"nombre": nombre, "dominio": dom, "gestor": f"Portal ({dom})", "tipo": "Preferencia de cookies"}
    return {
        "nombre": nombre,
        "dominio": dom,
        "gestor": f"Portal ({dom})" if es_propia else f"Externo ({dom})",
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
    return {
        "dominio_auditado": dominio,
        "spf": spf,
        "dmarc": dmarc,
        "politica_dmarc": politica_dmarc,
        "estado": estado
    }

def auditar_ssl(dominio):
    ctx = ssl.create_default_context()
    try:
        with socket.create_connection((dominio, 443), timeout=5) as sock:
            with ctx.wrap_socket(sock, server_hostname=dominio) as ssock:
                cert = ssock.getpeercert()
                exp = datetime.strptime(cert["notAfter"], "%b %d %H:%M:%S %Y %Z")
                ahora_utc = datetime.now(timezone.utc).replace(tzinfo=None)
                dias = (exp - ahora_utc).days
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

def auditar_ssl_con_redireccion(dominio_entrada, host_final):
    """Comprueba el SSL del dominio de entrada y del host final tras redirección."""
    ssl_entrada = auditar_ssl(dominio_entrada)
    if ssl_entrada["valido"]:
        return {
            **ssl_entrada,
            "redireccion_sin_certificado": False,
            "dominio_entrada": dominio_entrada,
            "host_final": host_final
        }

    # Si el dominio de entrada falló pero la web redirige a otro host (ej. www. o dominio nuevo)
    if host_final and host_final != dominio_entrada:
        ssl_final = auditar_ssl(host_final)
        if ssl_final["valido"]:
            return {
                **ssl_final,
                "redireccion_sin_certificado": True,
                "dominio_entrada": dominio_entrada,
                "host_final": host_final,
                "error_entrada": ssl_entrada.get("error"),
                "estado": "mejorable"
            }

    return {
        **ssl_entrada,
        "redireccion_sin_certificado": False,
        "dominio_entrada": dominio_entrada,
        "host_final": host_final or dominio_entrada
    }

def auditar_pagina_playwright(browser, url, dominio_ref, buscar_sede=False):
    trackers_dict = {}
    librerias = []
    cabeceras = {"hsts": False, "csp": False, "x_frame": False, "x_content_type": False}
    cabeceras_raw = {}
    set_cookies_raw = {}
    cookies_detalladas = []
    url_final = url
    host_final = dominio_ref
    dom_final = dominio_ref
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
            es_doc = res.request.resource_type == "document"
            if es_doc or dominio_ref in res.url.lower():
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
        parsed_final = urlparse(url_final)
        if parsed_final.netloc:
            host_final = parsed_final.netloc.lower().split(":")[0]
            dom_final = host_final[4:] if host_final.startswith("www.") else host_final

        if resp:
            hdrs = {k.lower(): v for k, v in resp.headers.items()}
            cabeceras["hsts"] = "strict-transport-security" in hdrs
            cabeceras["csp"] = "content-security-policy" in hdrs
            cabeceras["x_frame"] = "x-frame-options" in hdrs
            cabeceras["x_content_type"] = "x-content-type-options" in hdrs
            for k in ("strict-transport-security", "content-security-policy", "x-frame-options", "x-content-type-options", "server"):
                if k in hdrs:
                    cabeceras_raw[k] = hdrs[k]

        if buscar_sede:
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
            sede_en_portada = buscar_sede_en_enlaces(enlaces, dom_final)

        for c in context.cookies():
            cookies_detalladas.append(clasificar_cookie(c, dom_final))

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
            "host_final": host_final,
            "dom_final": dom_final,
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
            "url_final": url, "host_final": dominio_ref, "dom_final": dominio_ref,
            "sede_en_portada": None, "cookies_previas": [], "set_cookies_raw": [],
            "trackers": [], "librerias": [], "cabeceras": cabeceras, "cabeceras_raw": {},
            "estado_cabeceras": "critico", "estado_privacidad": "critico", "estado_codigo": "critico",
            "accesible": False, "error": str(e)
        }
    finally:
        context.close()

def auditar_sede(browser, dominio, municipio, url_en_portada=None):
    url_encontrada = None
    host_encontrado = None
    origen = "No localizada"

    if url_en_portada:
        url_encontrada = url_en_portada
        host_encontrado = urlparse(url_en_portada).netloc.lower().split(":")[0]
        origen = "Enlace detectado en la portada"
    else:
        slug = re.sub(r"[^a-z0-9]", "", normalizar(municipio))
        candidatos = [
            (f"sede.{dominio}", False),
            (f"sedeelectronica.{dominio}", False),
            (f"{slug}.sedelectronica.es", True),
        ]
        for cand, validar_http in candidatos:
            ssl_test = auditar_ssl(cand)
            if not ssl_test["valido"]:
                continue
            if validar_http:
                try:
                    r = requests.get(f"https://{cand}", timeout=6, allow_redirects=True)
                    if r.status_code != 200 or cand not in r.url.lower():
                        continue
                except Exception:
                    continue
            host_encontrado = cand
            url_encontrada = f"https://{cand}"
            origen = "Detección automática por patrón"
            break

    if not host_encontrado:
        return {
            "dominio": f"sede.{dominio}", "url": None, "plataforma": None,
            "origen": origen, "detectada": False, "ssl": None, "web": None, "estado": "mejorable"
        }

    web_sede = auditar_pagina_playwright(browser, url_encontrada, host_encontrado, buscar_sede=False)
    host_sede_final = web_sede.get("host_final") or host_encontrado
    ssl_sede = auditar_ssl_con_redireccion(host_encontrado, host_sede_final)

    if not ssl_sede["valido"] or web_sede["estado_privacidad"] == "critico" or web_sede["estado_cabeceras"] == "critico":
        estado_sede = "critico"
    elif ssl_sede["estado"] != "ok" or web_sede["estado_privacidad"] != "ok" or web_sede["estado_cabeceras"] != "ok":
        estado_sede = "mejorable"
    else:
        estado_sede = "ok"

    return {
        "dominio": host_sede_final,
        "url": web_sede.get("url_final") or url_encontrada,
        "plataforma": detectar_plataforma_sede(host_sede_final, dominio),
        "origen": origen,
        "detectada": True,
        "ssl": ssl_sede,
        "web": web_sede,
        "estado": estado_sede
    }

def auditar_pagespeed(host):
    if not USAR_PAGESPEED:
        return {"rendimiento": None, "accesibilidad": None, "estado": "sin_datos"}
    try:
        api = f"https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=https://{host}&strategy=mobile&category=performance&category=accessibility"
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

def crear_snapshot(ayto):
    return {
        "score": ayto["score"],
        "dns_estado": ayto["dns"]["estado"],
        "priv_estado": ayto["web"]["estado_privacidad"],
        "n_trackers": len(ayto["web"].get("trackers", [])),
        "cabeceras": ayto["web"].get("cabeceras", {}),
        "sede_detectada": ayto["sede"].get("detectada", False),
        "sede_estado": ayto["sede"].get("estado", "mejorable"),
        "ssl_valido": ayto["ssl"].get("valido", False),
        "ssl_redireccion_mal": ayto["ssl"].get("redireccion_sin_certificado", False),
        "acc": ayto["pagespeed"].get("accesibilidad")
    }

def detectar_cambios(prev, curr):
    cambios = []
    orden_estado = {"critico": 0, "mejorable": 1, "ok": 2}

    if orden_estado.get(curr["dns_estado"], 0) > orden_estado.get(prev["dns_estado"], 0):
        cambios.append("Mejoró la protección del correo electrónico (SPF/DMARC)")
    elif orden_estado.get(curr["dns_estado"], 0) < orden_estado.get(prev["dns_estado"], 0):
        cambios.append("Empeoró la protección del correo electrónico (SPF/DMARC)")

    nombres_cab = {"hsts": "HSTS", "csp": "CSP", "x_frame": "X-Frame-Options", "x_content_type": "X-Content-Type-Options"}
    for k, nombre in nombres_cab.items():
        antes = prev.get("cabeceras", {}).get(k, False)
        ahora = curr.get("cabeceras", {}).get(k, False)
        if not antes and ahora:
            cambios.append(f"Activó la cabecera defensiva {nombre}")
        elif antes and not ahora:
            cambios.append(f"Dejó de enviar la cabecera {nombre}")

    diff_tr = curr["n_trackers"] - prev["n_trackers"]
    if diff_tr < 0:
        cambios.append(f"Eliminó {abs(diff_tr)} rastreador(es) previos al consentimiento")
    elif diff_tr > 0:
        cambios.append(f"Aparecieron {diff_tr} nuevo(s) rastreador(es) sin consentimiento")

    if not prev["ssl_valido"] and curr["ssl_valido"]:
        cambios.append("Restableció un certificado HTTPS válido")
    elif prev["ssl_valido"] and not curr["ssl_valido"]:
        cambios.append("Fallo detectado en el certificado HTTPS principal")

    if prev.get("ssl_redireccion_mal") and not curr.get("ssl_redireccion_mal") and curr["ssl_valido"]:
        cambios.append("Corrigió el certificado SSL en la redirección del dominio de entrada")

    if not prev["sede_detectada"] and curr["sede_detectada"]:
        cambios.append("Sede Electrónica localizada y auditada")
    elif prev["sede_detectada"] and curr["sede_detectada"]:
        if orden_estado.get(curr["sede_estado"], 0) > orden_estado.get(prev["sede_estado"], 0):
            cambios.append("Mejoró el estado técnico de la Sede Electrónica")
        elif orden_estado.get(curr["sede_estado"], 0) < orden_estado.get(prev["sede_estado"], 0):
            cambios.append("Empeoró el estado técnico de la Sede Electrónica")

    if prev.get("acc") is not None and curr.get("acc") is not None and abs(curr["acc"] - prev["acc"]) >= 5:
        verbo = "subió" if curr["acc"] > prev["acc"] else "bajó"
        cambios.append(f"Accesibilidad móvil {verbo} de {prev['acc']} a {curr['acc']}/100")

    return cambios

def actualizar_historico(resultados, ruta="historico_asturias.json"):
    historico = {"ultima_actualizacion": None, "concejos": {}, "eventos": []}
    if os.path.exists(ruta):
        try:
            with open(ruta, "r", encoding="utf-8") as f:
                historico = json.load(f)
        except Exception:
            pass

    hoy = datetime.now().strftime("%Y-%m-%d")
    historico["ultima_actualizacion"] = datetime.now().strftime("%Y-%m-%d %H:%M")
    concejos_hist = historico.setdefault("concejos", {})
    eventos = historico.setdefault("eventos", [])

    for ayto in resultados:
        dom = ayto["dominio"]
        snap_actual = crear_snapshot(ayto)
        registro = concejos_hist.get(dom)

        if not registro:
            ayto["delta"] = 0
            concejos_hist[dom] = {
                "municipio": ayto["municipio"],
                "ultimo_snapshot": snap_actual,
                "puntos": [{"fecha": hoy, "score": ayto["score"], "delta": 0, "cambios": []}]
            }
            continue

        snap_prev = registro.get("ultimo_snapshot") or snap_actual
        delta = ayto["score"] - snap_prev.get("score", ayto["score"])
        cambios = detectar_cambios(snap_prev, snap_actual)
        ayto["delta"] = delta

        puntos = registro.setdefault("puntos", [])
        if puntos and puntos[-1].get("fecha") == hoy:
            puntos[-1]["score"] = ayto["score"]
            if delta != 0:
                puntos[-1]["delta"] = delta
            if cambios:
                puntos[-1]["cambios"] = cambios
        else:
            puntos.append({"fecha": hoy, "score": ayto["score"], "delta": delta, "cambios": cambios})
            registro["puntos"] = puntos[-26:]

        if delta != 0 or cambios:
            eventos.insert(0, {
                "fecha": hoy,
                "municipio": ayto["municipio"],
                "dominio": dom,
                "score_anterior": snap_prev.get("score", ayto["score"]),
                "score_nuevo": ayto["score"],
                "delta": delta,
                "cambios": cambios if cambios else [f"Puntuación actualizada de {snap_prev.get('score')} a {ayto['score']}/100"]
            })

        registro["municipio"] = ayto["municipio"]
        registro["ultimo_snapshot"] = snap_actual

    historico["eventos"] = eventos[:200]
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(historico, f, indent=2, ensure_ascii=False)
    print(f"Histórico actualizado en {ruta} ({len(historico['eventos'])} eventos registrados).")

def ejecutar_ranking():
    descargar_geojson_asturias()
    resultados = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for idx, (municipio, dominio) in enumerate(CONCEJOS, 1):
            print(f"[{idx}/{len(CONCEJOS)}] Auditando {municipio} ({dominio})...")

            # 1. Playwright primero para descubrir redirecciones (ej. ayto-castrillon.es -> castrillon.es o www.)
            web_res = auditar_pagina_playwright(browser, f"https://{dominio}", dominio, buscar_sede=True)
            host_final = web_res.get("host_final") or dominio
            dom_final = web_res.get("dom_final") or dominio

            # 2. SSL sobre dominio de entrada y host final
            ssl_res = auditar_ssl_con_redireccion(dominio, host_final)

            # 3. DNS sobre el dominio real (con respaldo al antiguo si el nuevo no tuviera correo)
            dns_res = auditar_dns(dom_final)
            if dns_res["estado"] == "critico" and dom_final != dominio:
                dns_alt = auditar_dns(dominio)
                if dns_alt["estado"] != "critico":
                    dns_res = dns_alt

            # 4. Sede y PageSpeed sobre la dirección real
            sede_res = auditar_sede(browser, dom_final, municipio, web_res.get("sede_en_portada"))
            ps_res = auditar_pagespeed(host_final)

            if ssl_res.get("redireccion_sin_certificado"):
                print(f"    -> Redirección sin certificado detectada: {dominio} -> {host_final} (SSL real OK)")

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
                "dominio_real": dom_final,
                "url_real": web_res.get("url_final") or f"https://{host_final}",
                "fecha": datetime.now().strftime("%Y-%m-%d %H:%M"),
                "score": score,
                "delta": 0,
                "dns": dns_res,
                "ssl": ssl_res,
                "web": web_res,
                "sede": sede_res,
                "pagespeed": ps_res
            })
            if USAR_PAGESPEED and not PAGESPEED_API_KEY:
                time.sleep(1.5)
        browser.close()

    actualizar_historico(resultados)
    resultados.sort(key=lambda x: x["score"], reverse=True)
    with open("ranking_asturias.json", "w", encoding="utf-8") as f:
        json.dump(resultados, f, indent=2, ensure_ascii=False)
    print("\n¡Listo! ranking_asturias.json e historico_asturias.json actualizados.")

if __name__ == "__main__":
    ejecutar_ranking()