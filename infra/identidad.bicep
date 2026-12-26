// Identidad con la que GitHub despliega, sin contraseñas. La crea una persona, una sola vez.
// Solo puede gestionar el grupo de recursos en el que se crea.

@allowed(['dev', 'pro'])
param entorno string

@description('Sujeto que GitHub presenta al desplegar desde ese entorno del repositorio.')
param sujeto string

param ubicacion string = resourceGroup().location

resource identidad 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'filmfit-${entorno}-github'
  location: ubicacion

  resource github 'federatedIdentityCredentials' = {
    name: 'github'
    properties: {
      issuer: 'https://token.actions.githubusercontent.com'
      subject: sujeto
      audiences: ['api://AzureADTokenExchange']
    }
  }
}

// «Colaborador»: crear y cambiar recursos, pero no dar permisos a otros.
var colaborador = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  'b24988ac-6180-42a0-ab88-20f7382dd24c'
)

resource permiso 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(resourceGroup().id, identidad.id, colaborador)
  properties: {
    roleDefinitionId: colaborador
    principalId: identidad.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

output idCliente string = identidad.properties.clientId
