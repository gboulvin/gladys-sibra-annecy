# Sibra Annecy

Próximas salidas de autobús previstas de la red Sibra (Annecy) en la parada que elija.

## Instalación

En Gladys, abra **Integraciones** y la tienda de integraciones externas. Busque **Sibra Annecy** y haga clic en **Instalar**. Espere a que arranque el contenedor.

## Configuración

Abra la pestaña **Configuración** y complete:

- **Parada**: nombre de la parada, p. ej. `BONLIEU` (acentos y mayúsculas no importan, se usan todos sus andenes);
- **Línea** (opcional): solo esta línea, p. ej. `1`;
- **Plazo de aviso**: el disparador de escena se activa cuando el próximo autobús sale dentro de estos minutos;
- **Intervalo de actualización**: frecuencia de cálculo de las salidas (mínimo un minuto).

El botón **Comprobar la parada y descargar el horario** indica si se encuentra la parada.

## Uso

La integración crea un dispositivo, **Sibra - <parada>**, con dos funciones: los minutos hasta la próxima salida y un texto con las siguientes. Añádalo desde la pestaña de descubrimiento y luego a sus paneles y escenas.

> Los horarios son los **teóricos** del archivo GTFS abierto de Sibra (data.gouv.fr). No hay tiempo real: no se muestran retrasos ni cancelaciones. El archivo se descarga al cambiar de parada y luego cada semana; el servicio solo funciona en Francia.

## Escenas y paneles

- **Disparador** _Autobús próximo a salir_: una vez por autobús cuando sale dentro del plazo de aviso. Variables: línea, destino, hora, minutos restantes, parada.
- **Acción** _Obtener la próxima salida_: devuelve `found`, `line`, `headsign`, `time` y `minutes` (campo de línea opcional).
- **Acción** _Actualizar el horario_: descarga de nuevo el horario.
- **Widget** _Próximas salidas_: los cinco próximos autobuses de la parada, con botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-sibra-annecy/issues).
