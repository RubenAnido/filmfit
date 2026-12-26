# FilmFit

[![Comprobaciones](https://github.com/RubenAnido/filmfit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/RubenAnido/filmfit/actions/workflows/ci.yml)

Planificador de sesiones de cine: partes de tus ratos libres y de las películas que quieres ver, y obtienes planes viables.

En desarrollo. Los requisitos están en [docs/filmfit-requisitos.md](docs/filmfit-requisitos.md). Este repositorio solo contiene datos ficticios.

## Usar tu cartelera

Con `npm run dev`, la aplicación usa el CSV más reciente de `data/real/`; si no hay ninguno, los datos ficticios. Git ignora esa carpeta y la versión compilada nunca la lee.

Para usar también la página «Cargar horarios», que busca en [TMDB](https://www.themoviedb.org) el idioma original de cada película y así distingue el cine español del doblado, crea el fichero `.env.local`. Git lo ignora y no se despliega.

```bash
FILMFIT_ALMACEN=data/real   # carpeta donde se guardan los horarios cargados
TMDB_CLAVE=tu-clave         # gratuita, en los ajustes de tu cuenta de TMDB, apartado «API»
```

Con `FILMFIT_ALMACEN`, los CSV copiados a mano dejan de leerse: hay que cargarlos en la página.

This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.

## Comandos

```bash
npm install     # instalar dependencias
npm run dev     # arrancar en http://localhost:3000
npm test        # pruebas unitarias
npm run lint    # revisar el código
npm run build   # compilar para producción
```
