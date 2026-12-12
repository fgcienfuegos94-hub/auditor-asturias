import { useMemo } from 'react';
import { BookOpen, ShieldCheck, AlertCircle, Mail, HelpCircle } from 'lucide-react';

const GLOSARIO = [
  { termino: 'OSINT pasivo', desc: 'Análisis basado únicamente en información pública y peticiones normales de navegador o DNS, sin intrusión, fuerza bruta ni escaneo de puertos.' },
  { termino: 'SPF y DMARC', desc: 'Registros del DNS que indican qué servidores tienen permiso para enviar correos en nombre de un ayuntamiento y ordenan bloquear o filtrar los falsos.' },
  { termino: 'DNSSEC y CAA', desc: 'Firmas y reglas DNS que impiden redirigir al vecino a una web falsa (DNSSEC) y limitan qué autoridades pueden emitir certificados SSL del concejo (CAA).' },
  { termino: 'HSTS y CSP', desc: 'Cabeceras HTTP que obligan al navegador a usar siempre conexión cifrada (HSTS) y bloquean la ejecución de scripts externos no autorizados (CSP).' },
  { termino: 'TLS 1.0 / 1.1', desc: 'Protocolos de cifrado antiguos retirados oficialmente por vulnerabilidades conocidas y prohibidos en las guías del Esquema Nacional de Seguridad (ENS).' },
  { termino: 'security.txt', desc: 'Archivo estándar (RFC 9116) publicado en /.well-known/security.txt que indica a qué buzón oficial avisar si se detecta un fallo de seguridad.' },
];

export default function Metodologia({ datos, onSeleccionar }) {
  const noMirado = useMemo(() => {
    const inaccesibles = datos.filter((d) => d.web?.accesible === false);
    const sinPageSpeed = datos.filter((d) => d.pagespeed?.accesibilidad == null);
    const sinSede = datos.filter((d) => !d.sede?.detectada);
    return { inaccesibles, sinPageSpeed, sinSede };
  }, [datos]);

  return (
    <div className="space-y-6">
      {/* ALCANCE Y NATURALEZA NO PUNITIVA */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <h2 className="text-base font-semibold text-white">Metodología, rigor técnico y enfoque de asistencia</h2>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          Este observatorio analiza semanalmente los portales institucionales y las Sedes Electrónicas de los 78 concejos del Principado de Asturias mediante técnicas <strong>100 % pasivas (OSINT)</strong>: consultas DNS estándar, negociación TLS/HTTPS y navegación automatizada limpia con Chromium (Playwright), exactamente igual que lo haría cualquier ciudadano desde su casa.
        </p>
        <p className="text-sm text-slate-400 leading-relaxed">
          <strong>Qué es y qué no es esta herramienta:</strong> No constituye una auditoría de certificación oficial ni una acusación de incumplimiento legal, sino una fotografía técnica verificable de lo observado en una fecha concreta. Su propósito es facilitar la mejora continua, detectar fallos sistémicos compartidos por proveedores y orientar el apoyo técnico a los concejos con menos recursos.
        </p>

        <div className="grid sm:grid-cols-3 gap-3 pt-2 text-xs">
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
            <div className="font-semibold text-emerald-400">Nivel Consolidado (75 – 100)</div>
            <p className="text-slate-400 mt-1">Buen nivel general en higiene técnica, cifrado, privacidad y correo institucional.</p>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
            <div className="font-semibold text-amber-400">Nivel En progreso (45 – 74)</div>
            <p className="text-slate-400 mt-1">Base operativa funcional con mejoras concretas pendientes de esfuerzo bajo o medio.</p>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
            <div className="font-semibold text-rose-400">Apoyo prioritario ({'<'} 45)</div>
            <p className="text-slate-400 mt-1">Concejos donde conviene priorizar asistencia técnica, renovación de cabeceras o correo.</p>
          </div>
        </div>
      </section>

      {/* PROTOCOLO DE RECTIFICACIÓN */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <Mail className="w-5 h-5 text-sky-400" />
          <h2 className="text-base font-semibold text-white">Protocolo de rectificación y solicitud de revisión</h2>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          Los sistemas automáticos pueden encontrar redirecciones atípicas, cortafuegos que bloquean navegadores automatizados o cambios recientes aún no reflejados en la captura semanal. Si representas a un ayuntamiento o proveedor y detectas una inexactitud —o ya habéis corregido un hallazgo—, puedes solicitar una revisión inmediata:
        </p>
        <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-300 pl-1">
          <li>Escribe a <a href="mailto:redireccion-gmail.outer058@passinbox.com" className="text-emerald-400 hover:underline font-medium">redireccion-gmail.outer058@passinbox.com</a> indicando el concejo, la URL oficial y el punto a revisar.</li>
          <li>Se verifica manualmente la evidencia pública y se corrige el detector si existiera un falso positivo.</li>
          <li>Se relanza la captura del concejo sin esperar al ciclo semanal y el cambio queda reflejado en el Muro de mejoras.</li>
        </ol>
      </section>

      {/* LO QUE NO HEMOS PODIDO MIRAR */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-base font-semibold text-white">Lo que no hemos podido mirar en la última captura</h2>
            <p className="text-xs text-slate-400">
              Que un portal no responda al robot o bloquee la petición automatizada no prueba que esté caído para los vecinos.
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4 text-xs">
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="font-semibold text-slate-200">Portadas con error o timeout ({noMirado.inaccesibles.length})</div>
            {noMirado.inaccesibles.length ? (
              <div className="flex flex-wrap gap-1.5">
                {noMirado.inaccesibles.map((d) => (
                  <button key={d.dominio} onClick={() => onSeleccionar(d)} className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-rose-300 cursor-pointer">
                    {d.municipio}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-emerald-400">Todas las portadas respondieron correctamente.</p>
            )}
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="font-semibold text-slate-200">Sede no localizada automáticamente ({noMirado.sinSede.length})</div>
            {noMirado.sinSede.length ? (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {noMirado.sinSede.map((d) => (
                  <button key={d.dominio} onClick={() => onSeleccionar(d)} className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-amber-300 cursor-pointer">
                    {d.municipio}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-emerald-400">Sede localizada en los 78 concejos.</p>
            )}
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="font-semibold text-slate-200">Sin datos de PageSpeed ({noMirado.sinPageSpeed.length})</div>
            <p className="text-slate-400">
              Cuando la API gratuita de Google PageSpeed no devuelve respuesta, <strong>no se penaliza la puntuación</strong> del concejo.
            </p>
          </div>
        </div>
      </section>

      {/* GLOSARIO CIUDADANO */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <HelpCircle className="w-5 h-5 text-indigo-400" />
          <h2 className="text-base font-semibold text-white">Glosario ciudadano de términos técnicos</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-3 text-xs">
          {GLOSARIO.map((g) => (
            <div key={g.termino} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1">
              <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> {g.termino}
              </div>
              <p className="text-slate-300 leading-relaxed">{g.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
