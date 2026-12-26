// Alerta de presupuesto de toda la suscripción. Se crea antes que nada.
// Avisa por correo, pero no corta el gasto.
targetScope = 'subscription'

@description('Correo que recibe los avisos. Se indica al desplegar; no se guarda en el repositorio.')
param correo string

@description('Importe mensual, en la moneda de la cuenta.')
param importe int = 5

@description('Primer día del mes en que empieza.')
param inicio string = utcNow('yyyy-MM-01')

resource presupuesto 'Microsoft.Consumption/budgets@2023-11-01' = {
  name: 'filmfit-mensual'
  properties: {
    category: 'Cost'
    amount: importe
    timeGrain: 'Monthly'
    timePeriod: {
      startDate: inicio
    }
    notifications: {
      gastoAl20: {
        enabled: true
        operator: 'GreaterThanOrEqualTo'
        threshold: 20
        thresholdType: 'Actual'
        contactEmails: [correo]
      }
      gastoAl100: {
        enabled: true
        operator: 'GreaterThanOrEqualTo'
        threshold: 100
        thresholdType: 'Actual'
        contactEmails: [correo]
      }
      previsionAl100: {
        enabled: true
        operator: 'GreaterThanOrEqualTo'
        threshold: 100
        thresholdType: 'Forecasted'
        contactEmails: [correo]
      }
    }
  }
}
