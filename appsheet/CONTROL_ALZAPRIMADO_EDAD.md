# Control de alzaprimado – seguimiento por edad (v5.9.0)

## Alcance y criterio

- Mantiene la secuencia vertical por familia implementada en v5.8.3; el estado manual confirmado sigue prevaleciendo.
- Criterio de disponibilidad para revisión confirmado por el usuario: **28 días calendario desde la última guía relacionada O cumplimiento de la secuencia vertical existente**. Si se cumplen los 28 días, no se exige además cumplir la secuencia; antes de 28 días, la secuencia existente también puede marcar el paño como candidato a revisión (verde claro). La leyenda anterior "DISPONIBLE DESCIMBRE" se sustituye por "CANDIDATO A REVISIÓN". No es una autorización estructural, ni acredita resistencia o fecha efectiva de hormigonado.
- La edad es **referencial**: `GUIAS.FECHA_EMISION` es fecha de documento, no un registro independiente de hormigonado. El usuario confirmó utilizar la fecha de guía como referencia para el control. Las fechas faltantes, futuras, imposibles, relaciones incompletas, DTE discordantes o claves ambiguas no generan candidato por edad; se preserva la secuencia preexistente. No se incorporan criterios de resistencia, carga ni restricciones de reapuntalamiento no acordados.
- No se modifica `DESALZAPRIMADO_CONFIRMADO`, su fecha, usuario ni observación. No hay acción automática de autorización ni de retiro.

## Tablas verificadas (GD Transex, America/Santiago)

| Tabla | Campos relevantes |
|---|---|
| GRILLA_LOSAS | ID_PANO, NIVEL, EJE_NUM_DESDE, EJE_NUM_HASTA, EJE_ALF_DESDE, EJE_ALF_HASTA |
| GUIA_PANO | ID_PANO, ID_REGISTRO_GUIA, ID_DTE |
| GUIAS | ID_REGISTRO, ID_DTE, FECHA_EMISION |
| CONTROL_ALZAPRIMADO | ID_PANO, DESALZAPRIMADO_CONFIRMADO, FECHA_DESALZAPRIMADO, USUARIO_DESALZAPRIMADO, OBSERVACION |
| VISTA_ALZAPRIMADO | ID_VISTA, NIVEL_DESDE, CANT_NIVELES, SVG_URI |

Cruce exacto de IDs: `GRILLA_LOSAS.ID_PANO = GUIA_PANO.ID_PANO` y
`GUIA_PANO.ID_REGISTRO_GUIA = GUIAS.ID_REGISTRO`. Si existe ID_DTE en el vínculo,
se comprueba contra el documento asociado. El valor más reciente de todas las guías
del paño es la referencia. El cálculo de días usa la fecha civil de Chile, no
intervalos de 24 horas susceptibles a cambios de horario.

## Pruebas y activación

`node --test tests/test_alzaprimado_edad.cjs` (sin dependencias externas; Apps Script simulado).
Incluye umbrales, múltiples guías, fecha inválida/futura/faltante, discordancia
de DTE, cambio de fecha local, secuencia original, confirmación manual y SVG
completo con verificación de las escrituras.

**No desplegar sin autorización del administrador y definición técnica de obra.**
El criterio de fecha de guía y la condición alternativa OR fueron confirmados por el usuario. La aprobación de despliegue y la autorización técnica de cada retiro siguen siendo independientes. No se ha alterado el editor AppSheet ni el Sheet real.
Verificar en una copia de prueba del proyecto Apps Script enlazado a una copia del
Sheet, con carpeta SVG de pruebas (sustituir SVG_FOLDER_ID), ejecutar
`actualizarVistaAlzaprimas()` y revisar el SVG y conteos. Con aprobación, reemplazar
el contenido del script actualmente instalado (no instalar ambos archivos ni
duplicar funciones), conservar el historial SVG y verificar el trigger existente
`snapshotAlzaprimasDiario` en zona America/Santiago. Si está activo, actualizará
la edad al regenerar; si no, crear un disparador solo después de la aprobación.
El nombre del archivo en Git se conserva para mantener el diff y evitar duplicar
la fuente, aunque la versión interna pasa a v5.9.0. El backend Cloud Run consume
las instantáneas; no necesita cambios en esta propuesta.
