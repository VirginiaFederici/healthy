/**
 * All user-facing strings (Spanish, Rioplatense). Add `en.ts` with the same shape later.
 * Placeholders use {name} and are filled with `fmt()` from ./index.
 */
export const es = {
  app: {
    name: "Nutri",
    tagline: "Tu compañera para comer bien sin complicarte.",
    disclaimer:
      "Nutri da estimaciones orientativas. No reemplaza el consejo de un médico o nutricionista.",
    loading: "Cargando…",
    save: "Guardar",
    saving: "Guardando…",
    cancel: "Cancelar",
    delete: "Borrar",
    back: "Volver",
    continue: "Continuar",
    optional: "opcional",
    genericError: "Algo salió mal. Probá de nuevo en un rato.",
    validationError: "Revisá los campos marcados.",
    skipToContent: "Saltar al contenido",
  },
  nav: {
    label: "Navegación principal",
    today: "Hoy",
    progress: "Progreso",
    targets: "Objetivos",
    settings: "Ajustes",
  },
  auth: {
    email: "Email",
    password: "Contraseña",
    passwordConfirm: "Repetí la contraseña",
    passwordHint: "Mínimo 8 caracteres, con letras y números.",
    login: {
      title: "Ingresá a Nutri",
      submit: "Ingresar",
      submitting: "Ingresando…",
      forgot: "¿Te olvidaste la contraseña?",
      noAccount: "¿No tenés cuenta?",
      signupLink: "Creá una",
      invalidCredentials: "El email o la contraseña no coinciden.",
      emailNotConfirmed:
        "Todavía no confirmaste tu email. Buscá el mensaje que te mandamos (fijate en spam).",
      linkError: "El link no es válido o ya venció. Pedí uno nuevo.",
      passwordUpdated: "Listo, ya podés ingresar con tu nueva contraseña.",
      sessionExpired: "Tu sesión venció. Ingresá de nuevo.",
    },
    signup: {
      title: "Creá tu cuenta",
      submit: "Crear cuenta",
      submitting: "Creando cuenta…",
      haveAccount: "¿Ya tenés cuenta?",
      loginLink: "Ingresá",
      notAllowed:
        "Por ahora Nutri funciona solo con invitación. Si te invitaron, usá el mismo email.",
      passwordsDontMatch: "Las contraseñas no coinciden.",
      checkEmailTitle: "Revisá tu email",
      checkEmailBody:
        "Te mandamos un link a {email} para confirmar tu cuenta. Si no lo ves, fijate en spam.",
    },
    forgot: {
      title: "Recuperá tu contraseña",
      body: "Escribí tu email y te mandamos un link para elegir una nueva.",
      submit: "Mandar link",
      submitting: "Mandando…",
      sent: "Si hay una cuenta con ese email, te llega un link en unos minutos.",
    },
    reset: {
      title: "Elegí una nueva contraseña",
      submit: "Cambiar contraseña",
      submitting: "Cambiando…",
      samePassword: "La nueva contraseña tiene que ser distinta de la anterior.",
    },
    logout: "Cerrar sesión",
    errors: {
      emailInvalid: "Escribí un email válido.",
      passwordWeak: "La contraseña necesita al menos 8 caracteres, con letras y números.",
      rateLimited: "Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo.",
    },
  },
  onboarding: {
    title: "Contanos de vos",
    intro:
      "Con estos datos calculamos tus objetivos diarios. Después los podés cambiar cuando quieras.",
    pregnancyNote:
      "Si estás embarazada, amamantando o tenés alguna condición médica, consultá con tu médico antes de seguir estos objetivos.",
    sections: {
      body: "Tu cuerpo",
      training: "Tu entrenamiento",
      food: "Tu comida",
    },
    displayName: "¿Cómo querés que te llamemos?",
    birthYear: "Año de nacimiento",
    sex: "Sexo biológico",
    sexHint: "Lo usamos solo para la fórmula de energía.",
    sexOptions: { female: "Femenino", male: "Masculino" },
    heightCm: "Altura (cm)",
    weightKg: "Peso (kg)",
    gymWeekdays: "¿Qué días vas al gimnasio?",
    otherTrainingWeekdays: "¿Otros entrenamientos suaves? (Pilates, yoga…)",
    stepsBand: "¿Cuántos pasos hacés en un día normal?",
    stepsOptions: {
      lt5k: "Menos de 5.000",
      "5k_8k": "5.000 a 8.000",
      "8k_12k": "8.000 a 12.000",
      gt12k: "Más de 12.000",
    },
    meatlessWeekdays: "¿Qué días no comés carne ni pescado?",
    likedFoods: "Comidas que te gustan",
    dislikedFoods: "Comidas que no te gustan",
    foodsHint: "Separalas con comas. Ej: pollo, yogur, banana",
    cookingAbility: "¿Cocinás?",
    cookingOptions: {
      no_cocino: "No cocino",
      basico: "Lo básico (microondas, hervir)",
      cocino: "Sí, cocino",
    },
    timezone: "Zona horaria",
    submit: "Calcular mis objetivos",
    submitting: "Calculando…",
    errors: {
      birthYear: "Escribí un año válido. Nutri es para mayores de 18 años.",
      sex: "Elegí una opción.",
      heightCm: "Escribí tu altura en centímetros (entre 100 y 250).",
      weightKg: "Escribí tu peso en kilos (entre 30 y 300).",
      stepsBand: "Elegí una opción.",
    },
  },
  weekdays: {
    short: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"],
    long: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"],
  },
  targets: {
    title: "Tus objetivos diarios",
    welcome:
      "¡Listo! Estos son tus objetivos para mantener el peso, ganar músculo y bajar grasa. Revisalos y cambiá lo que quieras.",
    intro: "Son rangos, no límites. Apuntá a quedar dentro del rango la mayoría de los días.",
    computedBadge: "Recomendados por Nutri",
    userBadge: "Editados por vos",
    restDay: "Día de descanso",
    gymDay: "Día de gimnasio",
    kcal: "Calorías",
    protein: "Proteína",
    carbs: "Carbohidratos",
    fat: "Grasas",
    fiber: "Fibra",
    proteinPerMeal: "Proteína por comida",
    mealsPerDay: "Comidas por día",
    min: "mínimo",
    max: "máximo",
    unitKcal: "kcal",
    unitG: "g",
    rangeLabel: "{label}: de {min} a {max} {unit}",
    explainKcal:
      "Calorías de mantenimiento: ni déficit ni superávit, para no subir de peso. Es una estimación (±5 %); la ajustamos con tu peso y cintura.",
    explainProtein:
      "1,6 a 2,0 g por kilo de peso por día, lo que muestra la evidencia para ganar músculo. Igual los días de gimnasio y de descanso.",
    explainCarbs:
      "No es una dieta baja en carbohidratos: los días de gimnasio suben para darte energía, sin pasarte de calorías.",
    explainFat: "Entre el 25 % y el 35 % de las calorías.",
    proteinHighNote:
      "Más de 2,2 g por kilo no mostró beneficios extra en los estudios. No es peligroso, pero no hace falta.",
    resetToComputed: "Volver a los valores recomendados",
    saved: "Guardamos tus objetivos.",
    errors: {
      range: "El mínimo no puede ser mayor que el máximo.",
      number: "Escribí un número válido.",
    },
  },
  today: {
    title: "Hoy",
    greeting: "Hola, {name}",
    greetingNoName: "Hola",
    isGymDay: "¿Entrenás hoy en el gimnasio?",
    gymDayYes: "Sí, hoy entreno",
    gymDayNo: "No, hoy descanso",
    targetsForToday: "Tus objetivos de hoy",
    mealsComingSoon: "Muy pronto vas a poder subir una foto de tu comida acá.",
  },
  progress: {
    title: "Progreso",
    intro:
      "Tu progreso se mide por la cintura y cómo te sentís, no solo por la balanza. Medite la cintura una vez por mes, a la altura del ombligo, en ayunas.",
    form: {
      title: "Registrar medida",
      date: "Fecha",
      weight: "Peso (kg)",
      waist: "Cintura (cm)",
      submit: "Guardar medida",
      needOne: "Completá el peso, la cintura o los dos.",
      futureDate: "La fecha no puede ser en el futuro.",
      weightRange: "Escribí un peso entre 30 y 300 kg.",
      waistRange: "Escribí una cintura entre 40 y 200 cm.",
    },
    saved: "Guardamos tu medida.",
    history: "Historial",
    kindWeight: "peso",
    kindWaist: "cintura",
    empty: "Todavía no registraste medidas.",
    deleteEntry: "Borrar medida del {date}",
    suggestion: {
      title: "Sugerencia del mes",
      not_enough_data:
        "Necesitamos tu peso de esta semana y de hace unas 4 semanas para darte una sugerencia.",
      keep: "Venís bien: tu peso está estable. Seguí igual.",
      add_half_starch:
        "Bajaste {kg} kg en 4 semanas. Para no perder músculo, sumá media porción de almidón (medio puño de arroz, papa o fideos) por día.",
      remove_half_starch_dinner:
        "Tu peso y tu cintura subieron. Probá con media porción menos de almidón en la cena.",
      measure_waist:
        "Tu peso subió {kg} kg. Medite la cintura: si no subió, probablemente sea músculo o líquido y está bien.",
    },
  },
  settings: {
    title: "Ajustes",
    profile: "Editar mis datos",
    targets: "Editar mis objetivos",
    exportData: "Descargar todos mis datos",
    deleteAccount: "Borrar mi cuenta",
    comingSoon: "Disponible muy pronto.",
    profileSaved: "Guardamos tus datos.",
  },
} as const;

export type Strings = typeof es;
