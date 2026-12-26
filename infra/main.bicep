// Infraestructura mínima de un entorno (DEV y, más adelante, PRO con otros parámetros).
// Todo entra en la cuota gratuita de Container Apps con un uso normal. Ver infra/README.md.

@description('Nombre del entorno, por ejemplo dev.')
@allowed(['dev', 'pro'])
param entorno string

@description('Imagen que se despliega, con su etiqueta.')
param imagen string

@description('Región. Por defecto, la del grupo de recursos.')
param ubicacion string = resourceGroup().location

@description('Número de la cuenta de GitHub del propietario. Vacío: sin inicio de sesión.')
param propietario string = ''

@description('Identificador de la aplicación OAuth de GitHub. Vacío: sin inicio de sesión.')
param githubClientId string = ''

@secure()
@description('Clave de la aplicación OAuth de GitHub. Vacía: sin inicio de sesión.')
param githubClientSecret string = ''

@secure()
@description('Clave de TMDB. Vacía: sin búsqueda de fichas.')
param tmdbClave string = ''

@description('Nombre de la cuenta que crea almacen.bicep. Vacío: sin carga de horarios.')
param almacen string = ''

// Todo o nada: la aplicación solo debe fiarse de las cabeceras de identidad si Azure las controla.
var conEntrada = !empty(propietario) && !empty(githubClientId) && !empty(githubClientSecret)
var secretoDeGitHub = 'github-client-secret'

// Los horarios reales solo tienen sentido si alguien puede entrar a verlos.
var conAlmacen = conEntrada && !empty(almacen)

// Las fichas se guardan junto a los horarios.
var conTmdb = conAlmacen && !empty(tmdbClave)
var secretoDeTmdb = 'tmdb-clave'

resource identidad 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = if (conAlmacen) {
  name: 'filmfit-${entorno}-app'
}

// Sin red privada ni almacén de registros: son las partes que costarían dinero estando paradas.
// Al no indicar destino, los registros solo se pueden ver en directo.
resource entornoDeContenedores 'Microsoft.App/managedEnvironments@2025-07-01' = {
  name: 'filmfit-${entorno}-entorno'
  location: ubicacion
  properties: {}
}

resource aplicacion 'Microsoft.App/containerApps@2025-07-01' = {
  name: 'filmfit-${entorno}'
  location: ubicacion
  identity: conAlmacen
    ? { type: 'UserAssigned', userAssignedIdentities: { '${identidad.id}': {} } }
    : { type: 'None' }
  properties: {
    environmentId: entornoDeContenedores.id
    configuration: {
      activeRevisionsMode: 'Single'
      secrets: concat(
        conEntrada ? [{ name: secretoDeGitHub, value: githubClientSecret }] : [],
        conTmdb ? [{ name: secretoDeTmdb, value: tmdbClave }] : []
      )
      ingress: {
        external: true
        targetPort: 3000
        allowInsecure: false
      }
    }
    template: {
      containers: [
        {
          name: 'web'
          image: imagen
          env: concat(
            conEntrada ? [{ name: 'FILMFIT_PROPIETARIO', value: propietario }] : [],
            conAlmacen
              ? [
                  {
                    name: 'FILMFIT_ALMACEN'
                    value: 'https://${almacen}.blob.${environment().suffixes.storage}/horarios'
                  }
                  { name: 'FILMFIT_IDENTIDAD', value: identidad!.properties.clientId }
                ]
              : [],
            conTmdb ? [{ name: 'TMDB_CLAVE', secretRef: secretoDeTmdb }] : []
          )
          // El tamaño más pequeño que ofrece el plan de consumo.
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
        }
      ]
      scale: {
        // Se apaga sin visitas, y nunca hay más de una copia: limita el gasto.
        minReplicas: 0
        maxReplicas: 1
      }
    }
  }
}

// Azure gestiona la entrada con GitHub y la sesión. Los visitantes pasan sin entrar: quién puede
// ver los datos reales lo decide la aplicación (src/acceso/).
resource autenticacion 'Microsoft.App/containerApps/authConfigs@2025-07-01' = {
  parent: aplicacion
  name: 'current'
  properties: {
    platform: {
      enabled: conEntrada
    }
    globalValidation: {
      unauthenticatedClientAction: 'AllowAnonymous'
    }
    httpSettings: {
      requireHttps: true
    }
    identityProviders: conEntrada
      ? {
          gitHub: {
            enabled: true
            registration: {
              clientId: githubClientId
              clientSecretSettingName: secretoDeGitHub
            }
          }
        }
      : {}
  }
}

output url string = 'https://${aplicacion.properties.configuration.ingress.fqdn}'
