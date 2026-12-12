# 🛡️ Observatorio de Salud Digital · 78 Concejos de Asturias

**Plataforma pública, automatizada y 100 % pasiva (OSINT) de seguimiento técnico en ciberseguridad, privacidad, accesibilidad y obligaciones digitales para los portales web y Sedes Electrónicas de los 78 municipios del Principado de Asturias.**

> 🌐 **Web en producción:** [auditor-asturias.vercel.app](https://auditor-asturias.vercel.app)
>
> 🔄 **Frecuencia de actualización:** Captura automática semanal (todos los domingos a las 03:00 UTC) mediante GitHub Actions.
>
> 🍪 **Privacidad por diseño:** Esta plataforma no instala cookies, no utiliza rastreadores de terceros ni recopila datos personales de quienes la visitan.

## 🎯 1. ¿Qué es este proyecto y qué problema resuelve?

Los portales web municipales y sus Sedes Electrónicas son la ventanilla pública del siglo XXI: a través de ellos, la ciudadanía paga impuestos, consulta bandos, solicita becas o presenta instancias oficiales con DNIe y Cl@ve. Sin embargo, muchos ayuntamientos —especialmente los más pequeños, sin departamento informático propio— arrastran descuidos técnicos que exponen a los vecinos a correos falsos (*phishing*), rastreo comercial sin permiso o barreras de accesibilidad.

Inspirado en modelos europeos de transparencia cívica y resiliencia municipal como **Basisbeveiliging.nl** (Países Bajos) y **Webperf.se** (Suecia), así como en el rigor editorial no punitivo de **Desgobierno Digital**, este observatorio adopta un enfoque **constructivo y de asistencia técnica**:

* **Para la ciudadanía:** Traduce conceptos técnicos complejos a un lenguaje claro, con pruebas verificables, glosario ciudadano y un generador de escritos oficiales (Ley 39/2015) para solicitar mejoras por Registro Electrónico.

* **Para los ayuntamientos y sus proveedores:** No se limita a señalar incidencias; entrega informes técnicos en PDF, códigos exactos del **Esquema Nacional de Seguridad (ENS)**, pruebas literales reproducibles y bloques de configuración listos para copiar y pegar según el servidor real detectado (`Nginx`, `Apache`, `IIS` o `Cloudflare`).

* **Para el análisis autonómico (Principado y FACC):** Ofrece un Panel Ejecutivo Regional con indicadores agregados, brecha urbano/rural, agrupación por proveedores (*efecto dominó*) y exportación masiva a Excel (CSV) y Dossier PDF autonómico.

## ✨ 2. Funcionalidades principales (v3.0)

* **📊 Panel Ejecutivo Regional (KPIs de Asturias):** Barra superior de mando con la foto global de los 78 concejos en 5 segundos: índice medio regional, % con correo protegido (SPF+DMARC), % libre de rastreadores previos, % con Sede en óptimo, brecha **Urbano (≥ 10.000 hab.) vs. Rural (< 10.000 hab.)** y bloque *"Por dónde empezar en Asturias"* (mejoras de alto impacto y bajo esfuerzo).

* **📥 Exportación masiva institucional:** Descarga en un clic de la matriz completa de los 78 concejos en **CSV compatible con Microsoft Excel en español** (UTF-8 BOM y separador `;`) y generación automática de un **Dossier Ejecutivo Regional en PDF** por comarcas y proveedores.

* **🗺️ Mapa interactivo de Asturias (SVG puro):** Representación geográfica de los 78 concejos basada en límites oficiales del INE (`GeoJSON`), coloreada por nivel de madurez sin depender de APIs externas de mapas.

* **📋 Directorio de Madurez Digital (enfoque no punitivo):** Sustituye el concepto de "ranking" por un directorio ordenado alfabéticamente por defecto, clasificando cada concejo en niveles orientados a la asistencia (*Consolidado ≥ 75*, *En progreso 45–74*, *Apoyo prioritario < 45*), con filtros justos por tramos de población (INE) y las 8 comarcas oficiales.

* **📈 Muro de mejoras e histórico semanal:** Compara cada captura semanal con la anterior (`historico_asturias.json`) para documentar qué concejos han activado cabeceras, eliminado rastreadores o subido su índice, con gráfica individual de evolución.

* **🏢 Radiografía de Proveedores ("Efecto dominó"):** Agrupa los 78 concejos por plataforma de Sede Electrónica, proveedor DNS (`NS`), gestor de contenidos (`CMS`) y servidor/hosting para visibilizar fallos sistémicos que se corrigen en bloque.

* **⚖️ Comparador cara a cara:** Permite enfrentar 2 o 3 concejos simultáneamente pilar por pilar.

* **📖 Metodología, Protocolo de Rectificación y Glosario:** Pestaña dedicada que explica el alcance real, publica el protocolo de revisión inmediata para ayuntamientos, ofrece un glosario ciudadano y lista transparentemente *"Lo que no hemos podido mirar"* (timeouts, sedes no localizadas o falta de datos de PageSpeed).

* **🔬 Dashboard forense por concejo (7 paneles):** Cada hallazgo incluye su **código normativo oficial** (ej. `ENS · mp.s.2`, `RD 1112/2018`, `Ley 2/2023`) y se despliega en 8 puntos: *Qué es, Por qué importa, La norma, La prueba literal, Compruébalo tú, Cómo se arregla (con código a medida), Esfuerzo/prioridad y Alcance/limitaciones*.

## 🏗️ 3. Arquitectura: cómo está hecho y por qué está diseñado así

El proyecto sigue una arquitectura **estática, automatizada y sin servidor (Serverless / JAMstack)** con coste operativo **0 €**, máxima resiliencia y superficie de ataque mínima.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    1. MOTOR DE AUDITORÍA (BACKEND)                      │
│  GitHub Actions (Cron semanal) ──▶ Python 3.12 + Playwright (Chromium)  │
│  • Consultas DNS (dnspython)      • Handshake TLS/SSL (socket/ssl)      │
│  • Navegación real sin cookies    • Inspección DOM (<form> y enlaces)   │
│  • Certificate Transparency       • Google PageSpeed Insights API v5    │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Genera y actualiza archivos JSON
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    2. ALMACENAMIENTO VERSIONADO                         │
│  Repositorio GitHub (web-auditor/public/)                               │
│  • ranking_asturias.json          • historico_asturias.json             │
│  • asturias_concejos.geojson                                            │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Despliegue automático (CI/CD)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    3. INTERFAZ WEB (FRONTEND)                           │
│  Vercel (CDN global + TLS 1.3 + CSP estricta)                           │
│  React + Vite + Tailwind CSS + Lucide Icons + jsPDF                     │
└─────────────────────────────────────────────────────────────────────────┘

```

### Organización modular del frontend (`web-auditor/src/`)

* `src/data/concejosMeta.js`: Datos estáticos de población (Padrón INE) y comarca oficial de los 78 concejos.

* `src/utils/auditoria.js`: Motor de reglas forenses, mapeo de medidas del ENS, parches de configuración a medida (`Nginx`/`Apache`/`IIS`), PDF técnico individual e Instancia General.

* `src/utils/exportadores.js`: Cálculo de KPIs regionales, brecha urbano/rural, *Quick Wins*, exportación CSV para Excel y Dossier Ejecutivo Regional en PDF.

* `src/components/`: Piezas visuales independientes (`PanelEjecutivo.jsx`, `MapaAsturias.jsx`, `Proveedores.jsx`, `Comparador.jsx`, `Metodologia.jsx`, `DetalleForense.jsx`).

* `src/App.jsx`: Orquestador principal de estado y navegación.

## 📖 4. Leyenda completa: qué se analiza y su marco normativo

### 1. Seguridad del Correo y DNS (`ENS · mp.s.1` y `mp.com.3`)

* **SPF (*Sender Policy Framework* — RFC 7208):** Lista oficial de servidores autorizados a enviar correo en nombre del ayuntamiento. Soporta registros TXT largos partidos en varias cadenas y evalúa el calificador final: valida `-all` (estricto) y `~all` (suave), advierte sobre `?all` (neutro) y marca como **prioritario/crítico** cualquier `+all` (abierto a todo Internet).

* **DMARC (RFC 7489):** Orden publicada en `_dmarc.<dominio>` para que los receptores bloqueen (`p=reject`) o filtren a spam (`p=quarantine`) correos suplantados. Distingue ausencia total y modo pasivo (`p=none`).

* **DNSSEC (RFC 4033 — Informativo):** Firma criptográfica del DNS (registro `DS`) frente a suplantación de resolución de nombres. **No penaliza** el índice.

* **Estándares DNS modernos (`IPv6`, `CAA`, `MTA-STS` — Informativo):** Comprueba conectividad IPv6 (`AAAA`), restricción de autoridades certificadoras autorizadas (`CAA`, RFC 8659) y cifrado obligatorio en correo entrante (`_mta-sts`, RFC 8461). **No penalizan** el índice.

### 2. Privacidad, Cookies y Botón "Rechazar" (`ENS · mp.info.1`, `LSSI-CE` y `RGPD`)

* **Rastreadores previos al consentimiento:** Verifica con un navegador real (Chromium/Playwright) si, nada más entrar sin tocar nada, la web envía peticiones a empresas externas (Google Analytics, Meta/Facebook, Hotjar, Clarity, DoubleClick).

* **Prueba interactiva del botón "Rechazar cookies" (Guía AEPD):** Busca si existe un botón de rechazo en primera capa, **hace clic, recarga la página** y comprueba si los rastreadores desaparecen de verdad o si el banner es meramente decorativo.

* **Banderas de cookies de sesión (`Secure`, `HttpOnly`, `SameSite` — `ENS · mp.s.2`):** Comprueba que las cookies técnicas de sesión viajen cifradas, ocultas a JavaScript y protegidas frente a CSRF.

### 3. Cabeceras de Seguridad HTTP y Endurecimiento (`ENS · mp.s.2` y `mp.com.2`)

* **HSTS (`Strict-Transport-Security`):** Fuerza HTTPS en futuras visitas.

* **CSP (`Content-Security-Policy`):** Barrera principal frente a XSS. Reconoce tanto la cabecera HTTP como la etiqueta `<meta http-equiv="Content-Security-Policy">`.

* **Protección Anti-Clickjacking (`X-Frame-Options` o CSP `frame-ancestors`):** Impide incrustar el portal en marcos invisibles ajenos. Valida tanto la cabecera clásica como la directiva moderna `frame-ancestors` en la cabecera HTTP CSP.

* **X-Content-Type-Options (`nosniff`):** Evita la ejecución errónea de archivos por *MIME sniffing*.

* **Fuga de versiones (`Server`, `X-Powered-By`, `Liferay-Portal`):** Detecta si el servidor expone números exactos de versión de software.

### 4. Sede Electrónica (`Ley 40/2015` — LRJSP)

* Localización automática desde la portada o patrones estándar, identificación de la plataforma (esPublico Gestiona, Sedipualba, Audifilm o dominio propio), vigencia de su certificado SSL, sus 4 cabeceras defensivas HTTP y ausencia de rastreadores comerciales dentro de un registro público oficial.

### 5. Accesibilidad y Rendimiento Móvil (`RD 1112/2018`)

* **Google Lighthouse (PageSpeed Insights API v5):** Mide accesibilidad y rendimiento en móvil.

* **Declaración de Accesibilidad obligatoria (art. 15 RD 1112/2018):** Comprueba si existe enlace visible en portada, que responda `200 OK` y extrae el último año de revisión citado en el documento.

### 6. Cifrado HTTPS, Protocolos TLS, Librerías y `security.txt` (`ENS · mp.com.2`, `op.exp.4` y `op.exp.7`)

* **Certificado SSL/TLS y redirecciones:** Valida vigencia (> 30 días) y realiza doble comprobación cuando un dominio antiguo o sin `www.` redirige a la web real (detectando errores de *Hostname mismatch*).

* **Protocolos TLS obsoletos (`TLS 1.0` y `TLS 1.1` — RFC 8996 / CCN-STIC-807):** Verifica si el servidor sigue aceptando cifrados inseguros retirados.

* **Librerías Frontend obsoletas:** Detecta versiones sin soporte de `jQuery` (`< 3.5.0`) o `Bootstrap` (`<= 4`).

* **`/.well-known/security.txt` (RFC 9116 — Informativo):** Canal estándar para divulgar vulnerabilidades de forma coordinada. **No penaliza** el índice.

### 7. Obligaciones Municipales, Formularios y Superficie Pasiva (`Ley 19/2013`, `Ley 2/2023`, `ENS · op.exp.1`)

* **Auditoría pasiva de formularios (`<form>`):** Inspecciona portada y Sede para detectar formularios que envíen por `http://` sin cifrar, usen `method="GET"` con campos sensibles (contraseña, DNI, correo, teléfono) o remitan datos personales a dominios externos.

* **Portal de Transparencia (Ley 19/2013 y Ley asturiana 8/2018):** Comprueba la presencia de enlace visible y operativo desde la portada.

* **Canal Interno de Información / Canal Ético (Ley 2/2023):** Comprueba de forma informativa si consta enlace visible en portada al sistema interno de información.

* **Superficie pública pasiva (`crt.sh` — `ENS · op.exp.1`):** Consulta los registros públicos de *Certificate Transparency* (sin enviar tráfico al ayuntamiento) para inventariar subdominios históricos o activos bajo el dominio municipal.

## 📊 5. Índice técnico de madurez (0 a 100)

| Pilar evaluado | Peso máximo | Óptimo | Mejorable | Prioritario | 
| ----- | ----- | ----- | ----- | ----- | 
| **1. Seguridad del Correo (SPF / DMARC)** | 20 pts | 20 | 10 | 0 | 
| **2. Privacidad, Trackers y Botón Rechazar** | 20 pts | 20 | 10 | 0 | 
| **3. Certificado HTTPS y Protocolos TLS** | 15 pts | 15 | 7 | 0 | 
| **4. Cabeceras HTTP** *(proporcional)* | 15 pts | `HSTS` (+4) · `CSP` (+4) · `Anti-Clickjacking` (+4) · `NoSniff` (+3) | — | 0 | 
| **5. Librerías Frontend** | 10 pts | 10 | 5 | 0 | 
| **6. Sede Electrónica** | 10 pts | 10 | 5 | 0 | 
| **7. Accesibilidad y Rendimiento (Lighthouse)** | 10 pts | 10 | 5 | 0 | 
| **TOTAL** | **100 pts** | **Consolidado (≥ 75)** | **En progreso (45–74)** | **Apoyo prioritario (< 45)** | 

> **Nota de equidad:** Si la API gratuita de Google PageSpeed no devuelve datos en una captura puntual, ese pilar **no penaliza** el índice. Igualmente, `DNSSEC`, `IPv6`, `CAA`, `MTA-STS`, `security.txt`, `Canal Ético` y `crt.sh` son indicadores informativos de madurez avanzada que no restan puntos.

## 💻 6. Instalación y ejecución en local

### Requisitos previos

* Python 3.10+

* Node.js 18+ y npm

### 1. Motor de auditoría (Python)

```
git clone https://github.com/fgcienfuegos94-hub/auditor-asturias.git
cd auditor-asturias

python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
playwright install chromium

# Modo prueba rápida (4 concejos en ~30 segundos, no sobrescribe el archivo real):
python3 scan_asturias.py --prueba

# Captura completa de los 78 concejos:
python3 scan_asturias.py

```

### 2. Interfaz web (React + Vite)

```
cd web-auditor
npm install
npm run dev

```

Abre `http://localhost:5173` en tu navegador. Para compilar la versión de producción: `npm run build`.

## ⚖️ 7. Metodología ética y protocolo de rectificación

* **Cero intrusión (100 % OSINT pasivo):** Todas las comprobaciones se realizan sobre información pública accesible para cualquier navegador o cliente DNS estándar. No se efectúan escaneos de puertos, fuerza bruta, *fuzzing* ni pruebas de carga.

* **Transparencia sobre limitaciones:** Ninguna captura automática sustituye a una auditoría manual o certificación oficial del ENS/WCAG. Cada ficha incluye el apartado *"8. Lo que no dice y lo que no se pudo mirar"*.

* **Protocolo de rectificación:** Cualquier ayuntamiento o proveedor puede solicitar la revisión o actualización inmediata de un dato a través del correo de contacto publicado en la pestaña **Metodología** y en el pie de página de la web.
