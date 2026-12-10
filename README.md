# Tu tienda · demo de tienda online de PuntoZero

Demo genérica de web de tienda (catálogo con categorías, buscador, orden, «Ver más», fichas de producto, carrito y pedido por WhatsApp). Todo el contenido es de ejemplo.

Publicada en https://tienda-ejemplo.puntozerosl.es (GitHub Pages, `noindex`).

## Probar en local

```
python3 -m http.server 8000
```

y abrir http://localhost:8000

## Dónde cambiar los datos

- `app.js`, constantes del principio: número de WhatsApp (`WA`), categorías, productos, tallas, colores y formatos.
- `index.html`: textos de las secciones (hero, cómo comprar, sobre nosotros, envíos, contacto).
- `img/`: imágenes de ejemplo en SVG (sustituir por las fotos reales).
- `styles.css`: colores y tipografías en las variables de `:root`.
