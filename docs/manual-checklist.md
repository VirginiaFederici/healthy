# Checklist manual · Fase 1

Tiempo estimado: **menos de 10 minutos** en tu iPhone (Safari). Marcá cada casilla.
Si algo falla, sacá una captura y anotá el número del paso.

> Antes de empezar: usá un email que esté invitado (ver README → "Invitar a alguien").
>
> **Dónde correrlo:** hasta que conectemos Vercel + Supabase (próximo paso), se puede correr en la
> Mac contra la versión local (`npm run dev` → http://localhost:3000; los emails llegan a
> http://127.0.0.1:54324). Los pasos del iPhone (16 y 20) requieren la versión publicada.

## M1 · Cuenta, datos y objetivos

**Registro y confirmación**

- [ ] 1. Abrí la app y tocá **Creá una**. Probá con una contraseña corta ("abc"): aparece "La contraseña necesita al menos 8 caracteres…".
- [ ] 2. Creá la cuenta con una contraseña válida. Ves "Revisá tu email".
- [ ] 3. Antes de confirmar, intentá ingresar: aparece "Todavía no confirmaste tu email".
- [ ] 4. Abrí el email (asunto "Confirmá tu cuenta de Nutri") y tocá **Confirmar mi cuenta**. Llegás a "Contanos de vos".

**Onboarding**

- [ ] 5. Tocá "Calcular mis objetivos" sin completar nada: aparecen errores en rojo debajo de cada campo.
- [ ] 6. Completá tus datos. Escribí el peso **con coma** (ej. 62,5). Elegí tus días de gimnasio.
- [ ] 7. Ves "¡Listo! Estos son tus objetivos…" con calorías, proteína, carbohidratos, grasas y fibra como rangos. Abajo de todo está el aviso "Nutri da estimaciones orientativas…".

**Objetivos**

- [ ] 8. Poné un mínimo más alto que el máximo (ej. grasas 90–80) y guardá: aparece "El mínimo no puede ser mayor que el máximo."
- [ ] 9. Cambiá la proteína máxima y guardá: aparece "Guardamos tus objetivos." y arriba dice "Editados por vos".
- [ ] 10. Tocá **Volver a los valores recomendados**: vuelve a decir "Recomendados por Nutri".

**Hoy**

- [ ] 11. En **Hoy** tocá "Sí, hoy entreno": el título cambia a "Día de gimnasio" y suben calorías y carbohidratos. La proteína no cambia.
- [ ] 12. Tocá "No, hoy descanso": vuelve a "Día de descanso".

**Progreso**

- [ ] 13. En **Progreso** cargá tu cintura (ej. 74,5). Aparece "Guardamos tu medida." y la ves en el historial junto con el peso del onboarding.
- [ ] 14. Intentá guardar sin peso ni cintura: aparece "Completá el peso, la cintura o los dos."
- [ ] 15. Borrá la medida de cintura: desaparece del historial.

**Sesión**

- [ ] 16. Cerrá Safari del todo y volvé a abrir la app: seguís con la sesión iniciada.
- [ ] 17. En **Ajustes** tocá **Cerrar sesión**: volvés a "Ingresá a Nutri".
- [ ] 18. Tocá "¿Te olvidaste la contraseña?", pedí el link, abrilo desde el email y elegí una contraseña nueva. Entrás directo a **Hoy**.

**Mac**

- [ ] 19. En la Mac (Safari o Chrome) ingresá con la misma cuenta: ves los mismos objetivos y medidas.

**Accesibilidad rápida (opcional, 2 min)**

- [ ] 20. Con VoiceOver activado, recorré el formulario de ingreso: lee "Email", "Contraseña" y el botón "Ingresar".
- [ ] 21. En la Mac, recorré **Progreso** solo con la tecla Tab: se ve dónde está el foco y podés guardar una medida.

## M2 · Foto → estimación

> En local, la "IA" es de prueba: siempre devuelve pollo, arroz y ensalada. Para probar con Claude
> de verdad hace falta tu clave de Anthropic (ver README).

- [ ] 22. En **Hoy** tocá **Subí una foto de tu comida**. Dice "Te quedan 30 análisis hoy."
- [ ] 23. Sacá o elegí una foto y escribí una nota, ej. "tiene aceite". Tocá **Analizar foto**: aparece "Analizando tu comida…".
- [ ] 24. Ves "Revisá y corregí" con la confianza, una pregunta para afinar y la lista de alimentos.
- [ ] 25. Cambiá la cantidad del arroz a 0,5: bajan sus calorías y el total de la comida.
- [ ] 26. Borrá un alimento y agregá otro con **+ Agregar alimento** (nombre y proteína en "Editar valores").
- [ ] 27. Guardá: volvés a **Hoy**, ves "Guardamos tu comida.", la comida en la lista y las barras actualizadas.
- [ ] 28. Cargá a mano (**Cargar a mano**) una cena de solo fideos: aparece el aviso de poca proteína con una sugerencia.
- [ ] 29. Con el wifi apagado, intentá analizar una foto: aparece "No hay conexión a internet".
- [ ] 30. Borrá una comida desde **Hoy**: desaparece y las barras bajan.
- [ ] 31. (Con Claude real) Sacale foto a algo que no sea comida: te avisa y te deja cargarla a mano.
- [ ] 32. (Con Claude real) Foto de un paquete con la tabla nutricional visible: la confianza debería ser alta y los rangos angostos.
