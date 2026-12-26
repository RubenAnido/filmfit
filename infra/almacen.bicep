// Almacén privado de los horarios reales y la identidad con la que entra la aplicación. Lo crea una
// persona, una sola vez: la identidad de GitHub no puede dar permisos.

@allowed(['dev', 'pro'])
param entorno string

param ubicacion string = resourceGroup().location

resource cuenta 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  // El nombre debe ser único en todo Azure, con 24 letras y números como máximo.
  name: 'filmfit${entorno}${uniqueString(resourceGroup().id)}'
  location: ubicacion
  kind: 'StorageV2'
  // La copia más barata: tres copias en el mismo centro. Los datos se pueden volver a cargar.
  sku: {
    name: 'Standard_LRS'
  }
  properties: {
    accessTier: 'Hot'
    // Se llega por internet, porque una red privada costaría dinero, pero siempre con identidad:
    // ni acceso anónimo ni claves compartidas.
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
  }

  resource ficheros 'blobServices' = {
    name: 'default'
    properties: {
      // Cada vez que se sustituye o se borra un fichero, lo anterior se conserva 14 días.
      deleteRetentionPolicy: {
        enabled: true
        days: 14
      }
      containerDeleteRetentionPolicy: {
        enabled: true
        days: 14
      }
    }

    resource contenedor 'containers' = {
      name: 'horarios'
      properties: {
        publicAccess: 'None'
      }
    }
  }
}

resource identidad 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'filmfit-${entorno}-app'
  location: ubicacion
}

// «Colaborador de datos de Storage Blob»: leer y escribir ficheros, y solo en ese contenedor.
var colaboradorDeDatos = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  'ba92f5b4-2d11-453d-a403-e96b0029c9fe'
)

resource permiso 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: cuenta::ficheros::contenedor
  name: guid(cuenta::ficheros::contenedor.id, identidad.id, colaboradorDeDatos)
  properties: {
    roleDefinitionId: colaboradorDeDatos
    principalId: identidad.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

output almacen string = cuenta.name
