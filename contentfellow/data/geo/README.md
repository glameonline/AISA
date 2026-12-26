# Bundled place data
A compact snapshot of [GeoNames](https://www.geonames.org) (populated places of 500 people or more), licensed
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Attribution is shown in the site footer and on the map.

It was built from the PyPI packages `geonamescache` and `reverse_geocoder`, both of which redistribute GeoNames data.
It contains 234,908 places with alternate names (all for large cities, up to 12 for others). It has no postcodes and leaves out places below 500 people.

For the complete, current data set (all villages, postcodes, every alternate name) run `npm run geo:import -- --dir <folder>`
with the official dumps. See `docs/MAP_INTEGRATION.md`.
