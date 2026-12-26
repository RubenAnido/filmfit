# Infraestructura

Lo mínimo para publicar la demo en Azure.

| Fichero | Qué crea |
|---|---|
| `presupuesto.bicep` | Alerta de gasto mensual de la suscripción (5, en la moneda de la cuenta). Va primero |
| `identidad.bicep` | La identidad con la que despliega GitHub, limitada a un grupo de recursos |
| `almacen.bicep` | El almacén privado de los horarios reales y la identidad con la que entra la aplicación |
| `main.bicep` | Un entorno: la aplicación en Container Apps, plan de consumo |

## Qué mantiene el coste al mínimo
- La aplicación se apaga sin visitas y nunca hay más de una copia, con 0,25 CPU y 0,5 GB.
- Los registros no se guardan; solo se ven en directo.
- La imagen se publica en GitHub Container Registry, no en un registro de Azure.
- No hay red privada, dominio propio ni base de datos. Los horarios son un fichero de menos de 1 MB en Azure Storage.

## Cómo se despliega
Cada fusión en `main` que pasa las comprobaciones publica la imagen probada, despliega DEV y comprueba que responde. No hay contraseñas guardadas: Azure confía en el entorno `dev` de este repositorio, que solo admite la rama `main`, y le da un permiso temporal.

El presupuesto, la identidad y el almacén se crean a mano, una sola vez:

```bash
az deployment sub create --location spaincentral --template-file infra/presupuesto.bicep --parameters correo=<correo>
az provider register --namespace Microsoft.App
az group create --name filmfit-dev --location spaincentral
# El sujeto es <prefijo>:environment:dev. El prefijo lo da: gh api repos/<dueño>/<repositorio>/actions/oidc/customization/sub
az deployment group create --resource-group filmfit-dev --template-file infra/identidad.bicep --parameters entorno=dev sujeto=<sujeto>
```

En el entorno `dev` de GitHub se guardan `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` y `AZURE_SUBSCRIPTION_ID`.

Para borrar DEV por completo basta con borrar el grupo de recursos `filmfit-dev`.

## Inicio de sesión
La aplicación reconoce al propietario por las cabeceras que añade la autenticación de Container Apps. `FILMFIT_PROPIETARIO` es el número de su cuenta de GitHub; sin esa variable, nadie puede entrar. `main.bicep` activa las dos cosas juntas, y solo si recibe los tres datos.

**No la configures sin activar a la vez la autenticación:** sin ella, cualquiera podría escribir esas cabeceras y hacerse pasar por el propietario.

1. En GitHub, *Settings > Developer settings > OAuth Apps*, se crea una aplicación por entorno. Su *callback URL* es `https://<dirección de la aplicación>/.auth/login/github/callback`.
2. En el entorno `dev` del repositorio se guardan las variables `PROPIETARIO` y `ENTRADA_CLIENT_ID`, y el secreto `ENTRADA_CLIENT_SECRET`.
3. El siguiente despliegue lo activa. Si falta alguno de los tres datos, lo desactiva.

Para cambiar la clave: generar otra en GitHub, sustituir el secreto, volver a desplegar y borrar la antigua.

## Fichas de TMDB
El secreto `TMDB_CLAVE` del entorno `dev` de GitHub llega a la aplicación como secreto de Container Apps. Si falta, los horarios se pueden cargar igual, pero no se buscan las fichas. Para cambiarla, basta con sustituirlo y volver a desplegar.

## Horarios reales
```bash
az provider register --namespace Microsoft.Storage --wait
az deployment group create --resource-group filmfit-dev --template-file infra/almacen.bicep --parameters entorno=dev --query properties.outputs.almacen.value
```

El nombre que devuelve se guarda en la variable `ALMACEN` del entorno `dev` de GitHub, y el siguiente despliegue activa la carga. Sin ella, o sin inicio de sesión, queda desactivada.

- El almacén no admite acceso anónimo ni claves. Solo entra la identidad `filmfit-dev-app`, y solo en el contenedor `horarios`.
- Al cargar unos horarios nuevos, los anteriores se conservan 14 días en Azure.
- En un entorno nuevo, activa el inicio de sesión en un despliegue y el almacén en el siguiente: así nunca hay datos reales mientras Azure empieza a controlar las cabeceras.

## La imagen
- `.dockerignore` excluye todo salvo lo que se admite a propósito.
- La comprobación «Imagen» coloca un fichero señuelo en `data/real` y falla si llega a la imagen.
- La imagen es pública: cualquiera puede ver su contenido. Los secretos nunca van dentro; se configurarán en Azure.
- Mientras solo exista DEV, la página pide a los buscadores que no la muestren (`src/app/layout.tsx`).
