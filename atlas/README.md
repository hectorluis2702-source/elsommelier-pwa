# Atlas del Sommelier

Atlas mundial de regiones vinícolas de El Sommelier RD. Parte del artifact de Claude y queda publicado como PWA propia en `/atlas/`.

## Qué incluye

- Mapa MapLibre con satélite nítido, atlas, topo, relieve, curvas de nivel y vista 3D
- Límites PDO municipales para regiones europeas que antes eran esquemáticas
- 149 lugares, fichas, favoritos, notas y comparador
- Estudio con quiz y flashcards
- Copia y carga del progreso en JSON
- Instalación como aplicación

## Uso local

Desde la raíz del repo:

```bash
npx serve . --listen 3000
```

Abre `http://localhost:3000/atlas/`.

## Datos

Los límites oficiales, compuestos o municipales se distinguen de los contornos esquemáticos. Las cifras por verificar siguen pendientes de contraste. El atlas es material educativo y no sustituye un pliego de condiciones.

### Prueba de convivencia sin conexión

Desde la raíz del repositorio, con Node.js 18 o posterior:

```sh
node --test tests/service-workers.test.cjs
```

Las pruebas ejecutan ambos service workers con CacheStorage y red simulados,
incluyen el orden de activación de ambas aplicaciones y comprueban que una
actualización no elimina cachés de la otra. Para la prueba de aceptación en un
navegador real, usar un perfil desechable y una sola URL HTTPS de preview:

1. Abrir la aplicación principal y verificar que se instaló su service worker.
2. Abrir `/atlas/`, verificar que su service worker está activo y que siguen
   presentes las cachés `elsommelier-rd-v2` y `atlas-sommelier-v4`.
3. Desconectar la red y recargar cada página (no usar «hard reload»).
   Deben abrir el shell y los archivos locales; las capas de satélite, relieve
   y otras peticiones externas pueden faltar sin conexión.
4. Volver a activar la red. Comprobar que la navegación, la consulta al backend
   y el mapa funcionan; usar solo datos de prueba para exportar/importar progreso.

La prueba automatizada no sustituye esta prueba de navegador.
