# Sibra Annecy

Next scheduled bus departures of the Sibra network (Annecy) at the stop of your choice.

## Installation

In Gladys, open **Integrations**, then the external integrations store. Search for **Sibra Annecy** and click **Install**. Wait for the container to start.

## Configuration

Open the **Configuration** tab and fill in:

- **Stop**: the name of the stop, e.g. `BONLIEU` (accents and case do not matter, all its platforms are used);
- **Line** (optional): only this line, e.g. `1`;
- **Alert delay**: the scene trigger fires when the next bus is due within this many minutes;
- **Refresh interval**: how often departures are computed (one minute minimum).

The **Check the stop and download the timetable** button tells you whether the stop is found.

## Usage

The integration creates one device, **Sibra - <stop>**, with two features: the minutes before the next departure and a text listing the next ones. Add it from the discovery tab, then to your dashboards and scenes.

> The times are the **scheduled** ones from the open GTFS file of Sibra (data.gouv.fr). There is no real-time data: delays and cancellations are not shown. The file is downloaded when the stop changes and then once a week; the service works in France only.

## Scenes and dashboards

- **Trigger** _Bus departing soon_: fired once per bus when it is due within the alert delay. Variables: line, destination, time, minutes left, stop.
- **Action** _Get the next departure_: returns `found`, `line`, `headsign`, `time` and `minutes` (optional line field).
- **Action** _Refresh the timetable_: downloads the timetable again.
- **Widget** _Next departures_: the next five buses of the stop, with a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-sibra-annecy/issues).
