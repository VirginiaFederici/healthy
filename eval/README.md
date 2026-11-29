# Eval de fotos (opcional, usa la API real y cuesta plata)

1. Poné tus fotos de comida en `eval/photos/` (JPG). **No se suben a git.**
2. Creá `eval/photos/labels.json` con los valores reales de cada foto (de la etiqueta del paquete, o pesando la comida una vez):

```json
[
  {
    "file": "yogur-granola.jpg",
    "note": "",
    "kcal": 350,
    "protein_g": 20,
    "carbs_g": 45,
    "fat_g": 9,
    "fiber_g": 4
  }
]
```

3. `npm run eval:photos` muestra cuántas fotos hay y el costo aproximado, **sin llamar a la API**.
4. `npm run eval:photos -- --yes` llama a la API y muestra, por macro: error promedio, sesgo (si tiende a pasarse o quedarse corto), en qué % de los casos el valor real cayó dentro del rango, y el costo por foto.
