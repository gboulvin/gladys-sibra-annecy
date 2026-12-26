# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.2] - 2026-12-26

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- Memory growth: date formatters are now built once and reused instead of at every call.

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-15

### Added

- First version of the Sibra Annecy integration: scheduled bus departures of an Annecy stop, read from the open Sibra GTFS timetable (France only, cloud, no real-time data).
- A stop device (minutes before the next bus, text of the next departures), the `departure_soon` scene trigger, the `get_next_departure` and `refresh_timetable` scene actions, the `next_departures` dashboard widget, and a "check the stop" button.
- Texts in English, French, German and Spanish; cover image.

### Removed

- The template demo code (weather station, plug, light, camera, motion sensor, Open-Meteo driver).

[Unreleased]: https://github.com/gboulvin/gladys-sibra-annecy/compare/v1.1.2...HEAD
[1.1.2]: https://github.com/gboulvin/gladys-sibra-annecy/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/gboulvin/gladys-sibra-annecy/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-sibra-annecy/releases/tag/v1.1.0
