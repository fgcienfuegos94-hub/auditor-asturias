export const TRAMOS_POBLACION = [
  { id: 'todos', label: 'Todos los tamaños' },
  { id: 'micro', label: '< 1.000 hab.' },
  { id: 'pequeno', label: '1.000 – 10.000 hab.' },
  { id: 'mediano', label: '10.000 – 50.000 hab.' },
  { id: 'grande', label: '> 50.000 hab.' },
];

export const COMARCAS_ASTURIAS = [
  'Todas',
  'Avilés',
  'Caudal',
  'Eo-Navia',
  'Gijón',
  'Nalón',
  'Narcea',
  'Oriente',
  'Oviedo',
];

// Datos de referencia (Padrón INE aprox. y Comarca oficial del Principado)
export const CONCEJOS_META = {
  'allande.es': { comarca: 'Narcea', poblacion: 1550 },
  'aller.es': { comarca: 'Caudal', poblacion: 10100 },
  'amieva.es': { comarca: 'Oriente', poblacion: 600 },
  'aviles.es': { comarca: 'Avilés', poblacion: 75500 },
  'belmontedemiranda.es': { comarca: 'Oviedo', poblacion: 1400 },
  'bimenes.es': { comarca: 'Oviedo', poblacion: 1650 },
  'boal.es': { comarca: 'Eo-Navia', poblacion: 1400 },
  'cabrales.es': { comarca: 'Oriente', poblacion: 1900 },
  'cabranes.es': { comarca: 'Oviedo', poblacion: 1090 },
  'candamo.es': { comarca: 'Avilés', poblacion: 1920 },
  'ayto-cnarcea.es': { comarca: 'Narcea', poblacion: 11400 },
  'cangasdeonis.es': { comarca: 'Oriente', poblacion: 6300 },
  'caravia.es': { comarca: 'Oriente', poblacion: 490 },
  'ayto-carreno.es': { comarca: 'Gijón', poblacion: 10200 },
  'ayto-caso.es': { comarca: 'Nalón', poblacion: 1430 },
  'ayto-castrillon.es': { comarca: 'Avilés', poblacion: 22100 },
  'castropol.es': { comarca: 'Eo-Navia', poblacion: 3250 },
  'ayuntamientodecoana.com': { comarca: 'Eo-Navia', poblacion: 3300 },
  'colunga.es': { comarca: 'Oriente', poblacion: 3150 },
  'corvera.es': { comarca: 'Avilés', poblacion: 15600 },
  'cudillero.es': { comarca: 'Avilés', poblacion: 4880 },
  'degania.org': { comarca: 'Narcea', poblacion: 790 },
  'elfranco.es': { comarca: 'Eo-Navia', poblacion: 3730 },
  'gijon.es': { comarca: 'Gijón', poblacion: 268500 },
  'ayto-gozon.org': { comarca: 'Avilés', poblacion: 10450 },
  'ayto-grado.es': { comarca: 'Oviedo', poblacion: 9650 },
  'grandasdesalime.es': { comarca: 'Eo-Navia', poblacion: 770 },
  'ibias.es': { comarca: 'Narcea', poblacion: 1110 },
  'illano.es': { comarca: 'Eo-Navia', poblacion: 290 },
  'ayto-illas.es': { comarca: 'Avilés', poblacion: 1050 },
  'langreo.as': { comarca: 'Nalón', poblacion: 38200 },
  'lasregueras.es': { comarca: 'Oviedo', poblacion: 1890 },
  'ayto-laviana.es': { comarca: 'Nalón', poblacion: 12300 },
  'aytolena.es': { comarca: 'Caudal', poblacion: 10300 },
  'llanera.es': { comarca: 'Oviedo', poblacion: 13900 },
  'ayuntamientodellanes.com': { comarca: 'Oriente', poblacion: 13500 },
  'mieres.es': { comarca: 'Caudal', poblacion: 36300 },
  'morcin.es': { comarca: 'Oviedo', poblacion: 2550 },
  'murosdenalon.es': { comarca: 'Avilés', poblacion: 1740 },
  'ayto-nava.es': { comarca: 'Oviedo', poblacion: 5240 },
  'ayto-navia.es': { comarca: 'Eo-Navia', poblacion: 8150 },
  'aytonorena.es': { comarca: 'Oviedo', poblacion: 5100 },
  'onis.es': { comarca: 'Oriente', poblacion: 730 },
  'oviedo.es': { comarca: 'Oviedo', poblacion: 220500 },
  'ayto-parres.es': { comarca: 'Oriente', poblacion: 5150 },
  'aytopenamelleraalta.es': { comarca: 'Oriente', poblacion: 510 },
  'aytopbpanes.es': { comarca: 'Oriente', poblacion: 1200 },
  'pesoz.es': { comarca: 'Eo-Navia', poblacion: 135 },
  'ayto-pilona.es': { comarca: 'Oriente', poblacion: 6750 },
  'ponga.es': { comarca: 'Oriente', poblacion: 570 },
  'pravia.es': { comarca: 'Avilés', poblacion: 7800 },
  'proaza.es': { comarca: 'Oviedo', poblacion: 700 },
  'quiros.es': { comarca: 'Oviedo', poblacion: 1150 },
  'ribadedeva.es': { comarca: 'Oriente', poblacion: 1700 },
  'ayto-ribadesella.es': { comarca: 'Oriente', poblacion: 5550 },
  'ayto-riberadearriba.es': { comarca: 'Oviedo', poblacion: 1850 },
  'ayuntamientoriosa.com': { comarca: 'Oviedo', poblacion: 1730 },
  'ayto-salas.es': { comarca: 'Oviedo', poblacion: 4780 },
  'sanmartindeoscos.es': { comarca: 'Eo-Navia', poblacion: 340 },
  'smra.org': { comarca: 'Nalón', poblacion: 15400 },
  'santirsodeabres.es': { comarca: 'Eo-Navia', poblacion: 400 },
  'santaeulaliadeoscos.es': { comarca: 'Eo-Navia', poblacion: 425 },
  'santoadriano.org': { comarca: 'Oviedo', poblacion: 285 },
  'sariego.org': { comarca: 'Oviedo', poblacion: 1270 },
  'ayto-siero.es': { comarca: 'Oviedo', poblacion: 52500 },
  'ayto-sobrescobio.es': { comarca: 'Nalón', poblacion: 830 },
  'somiedo.es': { comarca: 'Oviedo', poblacion: 1060 },
  'sotodelbarco.com': { comarca: 'Avilés', poblacion: 3800 },
  'tapiadecasariego.es': { comarca: 'Eo-Navia', poblacion: 3600 },
  'taramundi.es': { comarca: 'Eo-Navia', poblacion: 570 },
  'aytoteverga.org': { comarca: 'Oviedo', poblacion: 1530 },
  'tineo.es': { comarca: 'Narcea', poblacion: 8800 },
  'valdes.es': { comarca: 'Eo-Navia', poblacion: 10950 },
  'vegadeo.es': { comarca: 'Eo-Navia', poblacion: 3850 },
  'villanuevadeoscos.es': { comarca: 'Eo-Navia', poblacion: 255 },
  'villaviciosa.es': { comarca: 'Gijón', poblacion: 15300 },
  'villayon.es': { comarca: 'Eo-Navia', poblacion: 1080 },
  'yernesytameza.es': { comarca: 'Oviedo', poblacion: 135 },
};

export function obtenerMetaConcejo(dominio) {
  return CONCEJOS_META[dominio] || { comarca: 'Asturias', poblacion: null };
}

export function obtenerTramoPoblacion(poblacion) {
  if (poblacion == null) return 'desconocido';
  if (poblacion < 1000) return 'micro';
  if (poblacion < 10000) return 'pequeno';
  if (poblacion < 50000) return 'mediano';
  return 'grande';
}

export function formatearPoblacion(poblacion) {
  if (poblacion == null) return 'N/D';
  return `${poblacion.toLocaleString('es-ES')} hab.`;
}
