# SEIS · La suerte del trompetista

Extensión digital del libro *La suerte del trompetista* (Alejandro Más).
Un dado, seis números y uno cada día: pulsa el dado, obtén tu número y vuelve mañana.

## Reglas

- Un sorteo al día, según la fecha local del dispositivo.
- Ciclos de seis: un número no se repite hasta que han salido los otros cinco.
- Todos los números disponibles tienen la misma probabilidad (`crypto.getRandomValues`, sin sesgo).
- Los días sin abrir la app no consumen números.
- El día en que sale el sexto número el ciclo se ve completo; al día siguiente empieza uno nuevo.
- Todo se guarda en `localStorage` (`seis:v1`): ciclo actual, fecha de cada resultado e historial de ciclos completados.

## Identidad visual

Tomada directamente de la cubierta del libro:

| Elemento | Valor |
| --- | --- |
| Naranja | `#E2552D` |
| Negro / blanco | `#000000` / `#FFFFFF` |
| Titulares | Anton |
| Texto | Fira Sans (Light 300, Regular 400, Medium 500, Black 900) |
| Dados | Cuadrados con esquinas de ~16 %, puntos de ~18 %, ligeramente girados |

En móvil, la pantalla es la portada (fondo negro con el dado naranja) con una franja naranja que
reproduce la leyenda de la contraportada. En pantallas anchas se convierte en el pliego completo:
contraportada naranja a la izquierda y portada negra a la derecha.

Las fuentes se sirven desde `public/fonts` (licencia SIL OFL, incluida).

## Estructura

```
public/
  index.html
  css/styles.css
  js/cycle.js    lógica del ciclo y persistencia (pura, con tests)
  js/dice.js     geometría de las caras del dado
  js/app.js      interfaz y animación
  fonts/  icons/  manifest.webmanifest
tests/cycle.test.mjs
vercel.json
```

## Desarrollo

```bash
npm run dev    # http://localhost:3000
npm test
```

## Despliegue en Vercel

Importa el repositorio en Vercel: no hay paso de compilación y `vercel.json` ya indica que se sirve
la carpeta `public`. También con la CLI: `npx vercel --prod`.
