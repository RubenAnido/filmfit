# Infraestructura

Lo mínimo para publicar la demo en Azure. Todavía no hay nada desplegado.

| Fichero | Qué crea |
|---|---|
| `presupuesto.bicep` | Alerta de gasto mensual de la suscripción (5, en la moneda de la cuenta). Va primero |
| `main.bicep` | Un entorno: la aplicación en Container Apps, plan de consumo |

## Qué mantiene el coste al mínimo
- La aplicación se apaga sin visitas y nunca hay más de una copia, con 0,25 CPU y 0,5 GB.
- Los registros no se guardan; solo se ven en directo.
- La imagen se publica en GitHub Container Registry, no en un registro de Azure.
- No hay red privada, dominio propio ni base de datos.

## La imagen
- `.dockerignore` excluye todo salvo lo que se admite a propósito.
- La comprobación «Imagen» coloca un fichero señuelo en `data/real` y falla si llega a la imagen.
- La imagen es pública: cualquiera puede ver su contenido. Los secretos nunca van dentro; se configurarán en Azure.
- Mientras solo exista DEV, la página pide a los buscadores que no la muestren (`src/app/layout.tsx`).
