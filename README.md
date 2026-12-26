# FilmFit

[![Comprobaciones](https://github.com/RubenAnido/filmfit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/RubenAnido/filmfit/actions/workflows/ci.yml)

Planificador de sesiones de cine: partes de tus huecos libres y de las películas que quieres ver, y obtienes planes viables.

En desarrollo. Los requisitos están en [docs/filmfit-requisitos.md](docs/filmfit-requisitos.md). Este repositorio solo contiene datos ficticios.

## Usar tu cartelera

Con `npm run dev`, la aplicación usa el CSV más reciente de `data/real/`; si no hay ninguno, los datos ficticios. Git ignora esa carpeta y la versión compilada nunca la lee.

### Saber qué está doblado

Los horarios no siempre distinguen el cine español del doblado. `npm run tmdb` busca el idioma original de cada película en [TMDB](https://www.themoviedb.org) y lo guarda en `data/real/idiomas.json`. La pantalla lo aplica al recargar la página.

1. Pide una clave gratuita en los ajustes de tu cuenta de TMDB, apartado «API».
2. Crea el fichero `.env.local` con la línea `TMDB_CLAVE=tu-clave`. Git lo ignora y no se despliega.
3. Ejecuta `npm run tmdb` cada vez que copies un CSV nuevo: solo consulta lo que falta.
4. Corrige las dudosas con su número de TMDB o con su idioma: `npm run tmdb -- <id> 12345` o `npm run tmdb -- <id> es`.

This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.

## Comandos

```bash
npm install     # instalar dependencias
npm run dev     # arrancar en http://localhost:3000
npm test        # pruebas unitarias
npm run lint    # revisar el código
npm run build   # compilar para producción
npm run tmdb    # averiguar el idioma original de tu cartelera
```
