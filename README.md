# Precios - Los Parientes

Buscador de precios para el celular. Lee los precios de `prices.txt`, funciona sin conexión una vez abierto y se puede instalar como app.

La búsqueda perdona errores: "spagueti", "magui", "cocakola" o abreviaciones como "elt" (Electrolit).

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html`, `style.css` | La página |
| `search.js` | Lector del txt y búsqueda |
| `app.js` | Lógica de la página |
| `prices.txt` | Lista de precios (se reemplaza para actualizar) |
| `sw.js`, `manifest.webmanifest`, `icons/` | Modo sin conexión e instalación como app |
| `.nojekyll` | Evita que GitHub Pages procese los archivos |

## Subirlo a GitHub (una sola vez)

1. Crea un repositorio nuevo en GitHub (por ejemplo `precios`).
2. Sube todo el contenido de esta carpeta a la raíz del repositorio (en la web: **Add file > Upload files**, arrastra los archivos y la carpeta `icons`, y **Commit changes**). El archivo `.nojekyll` puede no verse en el explorador de tu PC; si no lo subes, igual funciona.
3. Ve a **Settings > Pages**. En **Source** elige **Deploy from a branch**, rama `main`, carpeta `/ (root)` y guarda.
4. En uno o dos minutos la página queda en `https://TU-USUARIO.github.io/precios/`.
5. Ábrela en el celular. En Android: menú de Chrome > **Instalar app** / **Agregar a la pantalla de inicio**. En iPhone: Safari > Compartir > **Agregar a pantalla de inicio**.

Nota: GitHub Pages es público. Cualquiera que tenga el enlace puede ver los precios. Si el repositorio es privado, Pages solo funciona con planes de pago.

## Actualizar los precios en la tienda

1. En el programa, abre **Administrar productos** y cambia lo que necesites.
2. Pulsa **Exportar para celular**. Se descarga un `prices.txt` nuevo.
3. En GitHub, entra al repositorio, abre `prices.txt` y reemplázalo: **Add file > Upload files** con el nuevo archivo (mismo nombre) y **Commit changes**.
4. En 1 o 2 minutos los celulares lo toman solos: al abrir la página (o al pulsar el botón de actualizar de arriba) descargan la lista nueva. La fecha que se ve arriba es la de la exportación.

Si no hay internet, la página muestra la última lista que guardó el celular.

## Formato de `prices.txt`

Texto plano, una línea por producto, separado por `;`:

```
# comentario
#updated=2026-12-29T15:58:00
Producto;Precio;Tipo;Prioridad;Opciones
Platano;2000;0;85;Verde, Amarillo
Papa;0;2;90;
```

- `Tipo` 2 significa precio variable (se muestra "Precio variable").
- `Prioridad` ordena los resultados (mayor primero).
- `Opciones` van separadas por coma. Buscar una opción (por ejemplo "fresa") también muestra el producto.
- También puedes editar el archivo a mano; las líneas con `#` se ignoran.

## Probarlo en tu PC

Abre una terminal en esta carpeta y ejecuta `python -m http.server 8000` (o `npx serve`), luego entra a `http://localhost:8000`. Abrir `index.html` con doble clic no funciona porque el navegador bloquea la lectura de `prices.txt`.
