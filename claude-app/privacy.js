// Consent, privacy notice and terms (Spanish). Kept in one file so a lawyer can review the exact
// wording. Changing anything material here → bump CONSENT_VERSION so everyone is asked again.
// Draft for legal review: not legal advice.

export const CONSENT_VERSION = "2026-11-29";
export const CONSENT_DATE_TEXT = "29 de noviembre de 2026";

/** What each checkbox on the consent screen says. All three are required to use Nutri. */
export function consentItems(mode) {
  return [
    {
      id: "health",
      text:
        "Acepto que Nutri guarde mis datos de salud (peso, medidas, comidas, actividad física y, si los importo, " +
        "datos de Apple Health) para calcular mis objetivos. Sé que son datos sensibles y que darlos es opcional: " +
        "nadie me obliga a cargarlos.",
    },
    {
      id: "transfer",
      text:
        mode === "device"
          ? "Acepto que las fotos y textos que mande a analizar se envíen a Claude (Anthropic, Estados Unidos), " +
            "usando mi propia cuenta de Claude. Mis demás datos quedan en este dispositivo."
          : "Acepto que mis datos se guarden en mi cuenta de Claude, en servidores de Anthropic en Estados Unidos, " +
            "y que las fotos y textos que mande a analizar se envíen a Claude usando mi propia cuenta.",
    },
    {
      id: "terms",
      text:
        "Leí y acepto los Términos de uso: soy responsable de los datos que cargo y de las decisiones que tome " +
        "con esta información, que es orientativa y no reemplaza a un profesional de la salud.",
    },
  ];
}

export const CONSENT_SUMMARY = [
  "Tus datos son tuyos: quien desarrolló Nutri no puede verlos, ni los vende ni los comparte.",
  "Podés descargarlos, corregirlos o borrarlos cuando quieras, desde Ajustes.",
  "Las fotos se mandan a Claude para estimar la comida y Nutri no las guarda.",
  "Nutri da estimaciones orientativas: no reemplaza a un médico o nutricionista.",
];

/** The privacy notice (Ley 25.326, art. 6) as [heading, paragraphs[]] pairs. */
export function privacySections(mode) {
  const where =
    mode === "device"
      ? "En este dispositivo, dentro del navegador o de la app de Claude. Nadie más puede leerlos desde afuera, " +
        "pero quien tenga acceso a tu teléfono desbloqueado podría. Si borrás los datos del navegador, se pierden."
      : "En tu cuenta de Claude, en servidores de Anthropic en Estados Unidos, separados de los de cualquier otra " +
        "persona. Ni quien desarrolló Nutri ni otras personas que usen la app pueden verlos.";
  return [
    [
      "Quién controla tus datos",
      [
        "Vos. Nutri no tiene una base de datos central: cada persona guarda sus propios datos en su cuenta de Claude o en su dispositivo, y es la titular y responsable de lo que carga.",
        "Quien desarrolló Nutri no accede a tus datos, no los vende y no los comparte.",
      ],
    ],
    [
      "Qué datos guarda Nutri",
      [
        "Los que vos cargás: un nombre opcional, año de nacimiento, sexo, altura, peso, cintura, comidas, preferencias de comida, días y tipo de entrenamiento, pasos, y los datos de Apple Health que elijas importar (pasos, entrenamientos, peso y, si los marcás, sueño y pulso en reposo).",
        "No guarda tu email, tu fecha de nacimiento completa ni tus fotos.",
      ],
    ],
    [
      "Para qué se usan",
      [
        "Solo para calcular tus objetivos de alimentación, estimar lo que comés, sugerirte comidas y mostrarte tu progreso. No se usan para publicidad ni se cruzan con otras fuentes.",
      ],
    ],
    ["Dónde se guardan", [where]],
    [
      "Fotos y textos que analiza Claude",
      [
        "Cuando analizás una foto, completás un alimento o pedís ideas, Nutri manda esa foto o ese texto a Claude (Anthropic, Estados Unidos) usando tu propia cuenta de Claude. Nutri no guarda la foto: solo la estimación y tus correcciones.",
        "Ese uso se rige además por los términos y la política de privacidad de Anthropic y por la configuración de privacidad de tu cuenta de Claude.",
      ],
    ],
    [
      "Por cuánto tiempo",
      ["Hasta que los borres. Podés borrar una comida, una medida o todo, cuando quieras."],
    ],
    [
      "Tus derechos",
      [
        "Acceso: en Ajustes podés descargar todos tus datos.",
        "Rectificación: podés corregir cualquier dato en la app.",
        'Supresión y retiro del consentimiento: en Ajustes, "Borrar todos mis datos" los elimina de forma definitiva.',
        "El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a los mismos en forma gratuita a intervalos no inferiores a seis meses, salvo que se acredite un interés legítimo al efecto conforme lo establecido en el artículo 14, inciso 3 de la Ley N° 25.326.",
        "La AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA, en su carácter de Órgano de Control de la Ley N° 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.",
      ],
    ],
    [
      "Cómo se protegen",
      [
        "Tus datos quedan separados de los de otras personas. Las copias de seguridad se cifran con una contraseña que solo vos conocés. Nutri no envía tus datos a ningún servidor propio y verifica las librerías que descarga.",
      ],
    ],
    [
      "Cambios",
      [
        `Versión del ${CONSENT_DATE_TEXT}. Si cambia algo importante, te lo vamos a pedir aceptar de nuevo.`,
      ],
    ],
  ];
}

/** Terms of use: the person is responsible for their data and decisions. */
export const TERMS = [
  "Nutri es una herramienta de uso personal que da estimaciones orientativas. No es un servicio médico ni nutricional y no reemplaza la consulta con un profesional de la salud.",
  "Sos la titular o el titular de los datos que cargás y sos responsable de que sean correctos y de cómo usás la información que te da Nutri. Las decisiones sobre tu alimentación y tu actividad física son tuyas.",
  "Consultá con un profesional antes de seguir estos objetivos, en especial si estás embarazada o amamantando, tenés una enfermedad, tomás medicación o tenés o tuviste un trastorno de la conducta alimentaria.",
  "Sos responsable de cuidar el acceso a tu dispositivo, a tu cuenta de Claude y a tus copias de seguridad. La contraseña de una copia no se puede recuperar: si la perdés, esa copia no se puede abrir.",
  "El uso de Claude dentro de Nutri consume el uso de tu plan de Claude y se rige también por los términos y la política de privacidad de Anthropic.",
  "Quien desarrolló Nutri no accede a tus datos ni los comparte. Nutri se ofrece tal cual, sin garantía de exactitud de las estimaciones. En la medida en que la ley lo permita, quien la desarrolló no responde por daños que resulten del uso de la app o de decisiones tomadas con su información.",
  "Nada de estos términos limita los derechos que te reconocen la Ley 25.326 de Protección de los Datos Personales y la Ley 24.240 de Defensa del Consumidor.",
  "Podés dejar de usar Nutri y borrar todos tus datos cuando quieras.",
];

/**
 * True when this profile accepted the current version of everything. With `mode`, the consent
 * must also be for that storage: data moved from the device to the Claude account is asked again.
 */
export function hasCurrentConsent(profile, mode) {
  const c = profile?.consent;
  return Boolean(
    c &&
    c.version === CONSENT_VERSION &&
    c.health &&
    c.transfer &&
    c.terms &&
    (!mode || c.mode === mode),
  );
}

export function consentRecord(mode, now = new Date()) {
  return {
    version: CONSENT_VERSION,
    accepted_at: now.toISOString(),
    mode,
    health: true,
    transfer: true,
    terms: true,
  };
}
