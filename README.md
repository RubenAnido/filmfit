# FilmFit

[![Comprobaciones](https://github.com/RubenAnido/filmfit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/RubenAnido/filmfit/actions/workflows/ci.yml)

Planificador de sesiones de cine: partes de tus huecos libres y de las películas que quieres ver, y obtienes planes viables.

En desarrollo. Los requisitos están en [docs/filmfit-requisitos.md](docs/filmfit-requisitos.md). Este repositorio solo contiene datos ficticios.

## Usar tu cartelera

Con `npm run dev`, la aplicación usa el CSV más reciente de `data/real/`; si no hay ninguno, los datos ficticios. Git ignora esa carpeta y la versión compilada nunca la lee.

## Comandos

```bash
npm install     # instalar dependencias
npm run dev     # arrancar en http://localhost:3000
npm test        # pruebas unitarias
npm run lint    # revisar el código
npm run build   # compilar para producción
```
