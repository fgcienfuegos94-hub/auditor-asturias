# 🛡️ Auditor Municipal · 78 Concejos de Asturias

**Plataforma pública, automatizada y 100 % pasiva (OSINT) de auditoría de ciberseguridad, privacidad, accesibilidad y calidad técnica para los portales web y Sedes Electrónicas de los 78 municipios del Principado de Asturias.**

> 🌐 **Web en producción:** [auditor-asturias.vercel.app](https://auditor-asturias.vercel.app)
>
> 🔄 **Frecuencia de actualización:** Escaneo automático semanal (todos los domingos a las 03:00 UTC) mediante GitHub Actions.
>
> 🍪 **Privacidad por diseño:** Esta plataforma no instala cookies, no utiliza rastreadores de terceros ni recopila datos personales de quienes la visitan.

---

## 🎯 1. ¿Qué es este proyecto y qué problema resuelve?

Los portales web municipales y sus Sedes Electrónicas son la ventanilla pública del siglo XXI: a través de ellos, los vecinos pagan impuestos, consultan bandos, solicitan becas o presentan instancias oficiales con DNIe y Cl@ve. Sin embargo, muchos ayuntamientos —especialmente los más pequeños, sin equipo informático propio— arrastran descuidos técnicos que exponen a la ciudadanía a correos falsos (*phishing*), rastreo comercial sin permiso o barreras de accesibilidad.

**Auditor Municipal de Asturias** nace con un enfoque **hiperlocal, transparente y constructivo**:

* **Para la ciudadanía:** Traduce conceptos técnicos complejos a un lenguaje claro, con pruebas verificables y un generador de escritos oficiales (Ley 39/2015) para solicitar mejoras por Registro Electrónico.
* **Para los ayuntamientos y sus proveedores:** No se limita a señalar fallos; entrega informes técnicos en PDF, pruebas literales reproducibles y bloques de configuración listos para copiar y pegar según el servidor real detectado (`Nginx`, `Apache`, `IIS` o `Cloudflare`).
* **Para el análisis sistémico:** Cruza datos por tamaño de población (INE), comarca y proveedores tecnológicos para demostrar cuándo un fallo no es culpa de un pueblo pequeño, sino de una configuración compartida que puede corregirse en bloque para decenas de concejos a la vez.

---

## ✨ 2. Funcionalidades principales (v2.0)

* **🗺️ Mapa interactivo de Asturias (SVG puro):** Representación geográfica de los 78 concejos basada en límites oficiales del INE (`GeoJSON`), coloreada según su estado de salud digital (Óptimo, Mejorable, Crítico) sin depender de APIs externas de mapas.
* **🏆 Ranking con filtros justos (Población INE y Comarca):** Permite comparar concejos en igualdad de condiciones filtrando por tramos de habitantes (`< 1.000`, `1.000–10.000`, `10.000–50.000`, `> 50.000`) y por las 8 comarcas oficiales de Asturias, calculando la nota media de cada grupo.
* **📈 Muro de mejoras e histórico semanal:** Cada semana el sistema compara la captura nueva con la anterior (`historico_asturias.json`) para registrar qué concejos han activado cabeceras, eliminado rastreadores o subido de puntuación, con gráfica individual de evolución.
* **🏢 Radiografía de Proveedores ("Efecto dominó"):** Agrupa los 78 concejos por plataforma de Sede Electrónica, proveedor DNS (`NS`), gestor de contenidos (`CMS`) y servidor/hosting para visibilizar patrones comunes.
* **⚖️ Comparador cara a cara:** Permite enfrentar 2 o 3 concejos simultáneamente pilar por pilar.
* **🔬 Dashboard forense por concejo:** Cada hallazgo se despliega en una ficha estructurada de **8 puntos**: *Qué es, Por qué importa, La norma, La prueba literal, Compruébalo tú, Cómo se arregla (con código a medida), Esfuerzo/prioridad y Alcance/limitaciones*.
* **📄 Exportación y acción directa:** Generación en el navegador de **Informes Técnicos en PDF** (`jsPDF`) y **Escritos de Instancia General** listos para el Registro Electrónico.

---

## 🏗️ 3. Arquitectura: cómo está hecho y por qué está diseñado así

El proyecto sigue una arquitectura **estática, automatizada y sin servidor (Serverless / JAMstack)** con coste operativo **0 €**, máxima resiliencia y superficie de ataque mínima.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    1. MOTOR DE AUDITORÍA (BACKEND)                      │
│  GitHub Actions (Cron semanal) ──▶ Python 3.12 + Playwright (Chromium)  │
│  • Consultas DNS (dnspython)      • Handshake TLS/SSL (socket/ssl)      │
│  • Navegación real sin cookies    • Google PageSpeed Insights API v5    │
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

### ¿Por qué se tomaron estas decisiones de diseño?

1. **Sin base de datos ni servidor backend tradicional:** Al compilar toda la auditoría en archivos JSON estáticos versionados en Git, la web no tiene base de datos que pueda sufrir inyecciones SQL, no necesita mantenimiento de servidores, carga en milisegundos desde la CDN de Vercel y mantiene un historial público auditable de cada cambio.
2. **Playwright (navegador real) en lugar de simples peticiones `curl`:** Muchas webs municipales cargan rastreadores de terceros o banners de cookies mediante JavaScript después de abrir la página. Usar un navegador Chromium real (`Playwright`) permite ver exactamente lo mismo que ve un vecino y realizar pruebas interactivas como pulsar el botón de *"Rechazar cookies"*.
3. **Mapa SVG local en lugar de Google Maps o Mapbox:** Al almacenar el `GeoJSON` simplificado dentro del propio repositorio y renderizarlo como SVG nativo en React, la web no realiza peticiones a terceros, respeta una política `Content-Security-Policy` (CSP) estricta y protege la privacidad del visitante.
4. **Arquitectura modular en React (`src/`):** El frontend está dividido por responsabilidades para facilitar su mantenimiento y evolución:
   * `src/data/concejosMeta.js`: Datos estáticos de población (INE) y comarcas.
   * `src/utils/auditoria.js`: Motor de reglas forenses, generación de parches por servidor (`Nginx`/`Apache`/`IIS`), PDF e Instancias.
   * `src/components/`: Piezas visuales independientes (`MapaAsturias.jsx`, `Proveedores.jsx`, `Comparador.jsx`, `DetalleForense.jsx`).
   * `src/App.jsx`: Orquestador principal de estado y navegación.

---

## 📖 4. Leyenda completa: qué se analiza y por qué importa

A continuación se detalla cada comprobación que realiza el auditor, explicada de forma comprensible y acompañada de su referencia técnica o normativa.

### 1. Seguridad del Correo y DNS (`SPF`, `DMARC` y `DNSSEC`)

* **SPF (*Sender Policy Framework* — RFC 7208):**
  * *En lenguaje claro:* Es la lista oficial de servidores que tienen permiso para enviar correos en nombre del ayuntamiento. Sin ella, cualquiera puede enviar un email haciéndose pasar por el concejo.
  * *Qué se mira:* Registro DNS tipo `TXT` (con soporte completo para registros largos divididos en múltiples cadenas) que contenga `v=spf1` y su calificador final: se validan `-all` (estricto) y `~all` (suave), se advierte sobre `?all` (neutro, no protege) y se marca como **crítico** cualquier registro que termine en `+all` (abierto a todo Internet).
* **DMARC (RFC 7489):**
  * *En lenguaje claro:* Es la orden que el ayuntamiento da a Gmail, Outlook o Proton sobre qué hacer si reciben un correo falso que suplanta su dominio.
  * *Qué se mira:* Registro `TXT` en `_dmarc.<dominio>`. Se diferencia entre ausencia total, modo pasivo (`p=none`, solo observa y no frena el fraude) y modo activo (`p=quarantine` o `p=reject`, bloquea o manda a spam el correo falso).
* **DNSSEC (RFC 4033 — Nivel avanzado):**
  * *En lenguaje claro:* Firma criptográfica de la "agenda telefónica" de Internet (DNS) para impedir que alguien desvíe al ciudadano hacia una copia falsa de la web municipal.
  * *Qué se mira:* Presencia del registro `DS` (*Delegation Signer*). **No resta puntos** si falta; se muestra como insignia de madurez avanzada.

### 2. Privacidad, Cookies y Botón "Rechazar" (`LSSI-CE` y `RGPD`)

* **Rastreadores previos al consentimiento:**
  * *En lenguaje claro:* Comprueba si, nada más entrar en la web y **sin pulsar "Aceptar"**, el portal ya está enviando tu visita e IP a empresas externas (Google Analytics, Meta/Facebook, Hotjar, Clarity, DoubleClick).
  * *Por qué importa:* El **art. 22.2 de la LSSI-CE** y el **RGPD** exigen consentimiento previo antes de activar rastreo no esencial.
* **Prueba real del botón "Rechazar cookies" (Guía AEPD):**
  * *En lenguaje claro:* La Agencia Española de Protección de Datos exige que rechazar cookies sea igual de fácil que aceptarlas (en la primera pantalla) y que la web obedezca. El auditor busca el botón de rechazo, **hace clic, recarga la página** y comprueba si los rastreadores desaparecen de verdad o si el banner era solo decorativo.
* **Banderas de seguridad en cookies de sesión (`Secure`, `HttpOnly`, `SameSite` — RFC 6265bis / OWASP):**
  * *En lenguaje claro:* Las cookies técnicas que identifican una sesión deben llevar tres candados: viajar solo cifradas (`Secure`), ser invisibles para scripts maliciosos (`HttpOnly`) y no enviarse desde webs ajenas (`SameSite`).

### 3. Cabeceras de Seguridad HTTP y Endurecimiento (`OWASP` / `ENS`)

* **HSTS (`Strict-Transport-Security` — RFC 6797):** Obliga al navegador a usar siempre HTTPS en futuras visitas, evitando interceptaciones en redes Wi-Fi públicas.
* **CSP (`Content-Security-Policy` — W3C):** Define desde qué orígenes está permitido cargar código JavaScript o recursos; es la barrera principal frente a ataques de inyección de código (`XSS`). El auditor reconoce tanto la cabecera HTTP `Content-Security-Policy` como su declaración mediante etiqueta HTML `<meta http-equiv="Content-Security-Policy">`.
* **Protección Anti-Clickjacking (`X-Frame-Options` — RFC 7034 / CSP `frame-ancestors`):** Impide que otra web maliciosa incruste la página del ayuntamiento dentro de un marco invisible (*clickjacking*). Se da por válida tanto la cabecera clásica `X-Frame-Options` como la directiva moderna `frame-ancestors` enviada en la cabecera HTTP `Content-Security-Policy`.
* **X-Content-Type-Options (`nosniff`):** Evita que el navegador "adivine" el tipo de un archivo y lo ejecute por error como código.
* **Fuga de versiones (`Server`, `X-Powered-By`, `Liferay-Portal`):** Detecta si el servidor anuncia públicamente números exactos de versión de software (ej. `Apache/2.4.37` o `PHP/7.4`), información innecesaria que facilita ataques automatizados.

### 4. Sede Electrónica (`Ley 40/2015` — LRJSP)

* *En lenguaje claro:* Es la oficina oficial donde se firman trámites con certificado digital o Cl@ve.
* *Qué se mira:* Localización automática desde la portada o patrones estándar, identificación de la plataforma (esPublico Gestiona, Sedipualba, Audifilm o dominio propio), vigencia de su certificado SSL, sus 4 cabeceras HTTP defensivas y la ausencia de rastreadores comerciales dentro de un registro público oficial.

### 5. Accesibilidad y Rendimiento Móvil (`RD 1112/2018`)

* **Auditoría móvil (Google Lighthouse / PageSpeed Insights API v5):** Mide contrastes de color, etiquetado para lectores de pantalla, estructura semántica y velocidad de carga en teléfonos móviles.
* **Declaración de Accesibilidad obligatoria (art. 15 RD 1112/2018):** Todas las webs públicas españolas deben enlazar a su declaración oficial y revisarla anualmente. El auditor comprueba si existe el enlace en portada, que no devuelva error `404` y extrae el último año de revisión citado en el texto.

### 6. Cifrado HTTPS, Protocolos TLS, Librerías y `security.txt`

* **Certificado SSL/TLS y redirecciones:** Verifica que el certificado sea válido y no caduque en menos de 30 días. Además, realiza una **doble comprobación** cuando un dominio antiguo o sin `www.` redirige a la web real (detectando errores de *Hostname mismatch* que muestran pantallas rojas de advertencia al ciudadano).
* **Protocolos TLS obsoletos (`TLS 1.0` y `TLS 1.1` — RFC 8996 / CCN-STIC-807):** Comprueba si el servidor sigue aceptando versiones antiguas de cifrado prohibidas por el Esquema Nacional de Seguridad.
* **Librerías Frontend obsoletas:** Revisa etiquetas `<script src="...">` públicas para detectar versiones antiguas sin soporte de `jQuery` (`< 3.5.0`) o `Bootstrap` (`<= 4`).
* **`/.well-known/security.txt` (RFC 9116 — Nivel avanzado):** Archivo estándar que indica a qué correo oficial avisar si alguien descubre una vulnerabilidad grave. **No resta puntos** si falta; suma como buena práctica de madurez.

---

## 📊 5. Sistema de puntuación (0 a 100)

Cada pilar aporta un peso máximo según su impacto directo en la seguridad y derechos del ciudadano:

| Pilar evaluado | Peso máximo | Óptimo | Mejorable | Crítico |
| :--- | :---: | :---: | :---: | :---: |
| **1. Seguridad del Correo (SPF / DMARC)** | 20 pts | 20 | 10 | 0 |
| **2. Privacidad, Trackers y Botón Rechazar** | 20 pts | 20 | 10 | 0 |
| **3. Certificado HTTPS y Protocolos TLS** | 15 pts | 15 | 7 | 0 |
| **4. Cabeceras de Seguridad HTTP** *(proporcional)* | 15 pts | `HSTS` (+4) · `CSP` (+4) · `Anti-Clickjacking` (+4) · `NoSniff` (+3) | — | 0 |
| **5. Librerías Frontend** | 10 pts | 10 | 5 | 0 |
| **6. Sede Electrónica** | 10 pts | 10 | 5 | 0 |
| **7. Accesibilidad y Rendimiento (Lighthouse)** | 10 pts | 10 | 5 | 0 |
| **TOTAL** | **100 pts** | **≥ 75 (Verde)** | **45–74 (Amarillo)** | **< 45 (Rojo)** |

> **Nota de equidad:** Si la API gratuita de Google PageSpeed no devuelve datos en una captura puntual, ese pilar se marca como `Sin datos` y **no penaliza** la puntuación del concejo. Igualmente, `DNSSEC` y `security.txt` son indicadores informativos de nivel avanzado que no restan puntos.

---

## 💻 6. Instalación y ejecución en local

Si deseas clonar el proyecto, auditarlo o probar mejoras en tu propio equipo (Linux / macOS / Windows WSL):

### Requisitos previos
* Python 3.10+
* Node.js 18+ y npm

### 1. Ejecutar el motor de auditoría (Python)
```bash
git clone https://github.com/fgcienfuegos94-hub/auditor-asturias.git
cd auditor-asturias

python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
playwright install chromium

# Modo prueba rápida (solo 4 concejos en ~30 segundos, no sobrescribe el ranking real):
python3 scan_asturias.py --prueba

# Escaneo completo de los 78 concejos (opcionalmente con PAGESPEED_API_KEY):
python3 scan_asturias.py
```

### 2. Levantar la interfaz web en desarrollo (React + Vite)
```bash
cd web-auditor
npm install
npm run dev
```
Abre `http://localhost:5173` en tu navegador. Para compilar la versión de producción: `npm run build`.

---

## ⚖️ 7. Metodología ética y aviso legal (OSINT Pasivo)

* **Cero intrusión:** Todas las comprobaciones se realizan exclusivamente sobre información pública y accesible para cualquier navegador o cliente DNS estándar. No se efectúan escaneos de puertos, fuerza bruta, fuzzing, explotación de vulnerabilidades ni pruebas de carga.
* **Limitaciones transparentes:** Ninguna auditoría automatizada sustituye a una auditoría manual completa o a una certificación oficial del ENS o de accesibilidad WCAG. Cada ficha incluye explícitamente un apartado *"8. Lo que no dice y lo que no se pudo mirar"*.
* **Derecho de revisión:** Si representas a un ayuntamiento de Asturias y has corregido alguno de los hallazgos publicados, puedes solicitar una revisión o actualización mediante el enlace de contacto del pie de página de la web.
