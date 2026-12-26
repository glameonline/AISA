# Map, places and business search

## Three separate parts

| Part | Default | Alternative |
| --- | --- | --- |
| Map picture | MapLibre with OpenFreeMap tiles | Google Maps |
| Towns and distances | Bundled GeoNames data in our database | Full GeoNames download |
| Business names | 12 fictional businesses (demo only) | Photon (OpenStreetMap) or Google Places |

If tiles do not load within 3.5 seconds, the map switches to a world outline stored in the app. Pins, distances and search keep working.

## Choosing a business search

| | Photon | Google Places |
| --- | --- | --- |
| Finds | What volunteers have added. Patchy for small shops | Nearly every business |
| Cost | Free shared server for light use. Run your own for more | See OPERATING_COSTS.md |
| Set | `BUSINESS_PROVIDER=photon` | `BUSINESS_PROVIDER=google`, `MAP_RENDERER=google`, both Google keys |

**Google's terms allow its place data only on a Google map.** The app refuses to start if the two are mixed, keeps the place ID, and deletes saved coordinates and addresses after 29 days.

Picking a business never proves you own it. It stays unclaimed until staff check it. A business that is missing can be added by hand with a pin.

Neither live adapter has been tried with the real service. Test both on staging.

## Google keys

Make two. The **server key** (`GOOGLE_PLACES_API_KEY`) is limited to Places API (New) and your server's address. The **browser key** (`GOOGLE_MAPS_BROWSER_KEY`) is visible to visitors, so limit it to Maps JavaScript API and your web address. Set a quota and budget in Google Cloud.

## Loading every village and postcode

The bundled data has 234,908 places of 500 people or more in every country, and **no postcodes**. For the rest, download from `download.geonames.org/export/dump/` and unzip into one folder:

- `countryInfo.txt`, `admin1CodesASCII.txt`, `admin2Codes.txt`
- `allCountries.txt` (every village) or `cities500.txt`
- `alternateNamesV2.txt` (other languages)
- from `/export/zip/`: `allCountries.txt`, renamed `allCountriesPostal.txt`

Then run `npm run geo:import -- --dir ./that-folder`. It can be run again safely. Full UK postcodes are in a separate GeoNames file (`GB_full.csv.zip`).

## Privacy on the map

Creators choose a town, never an address. Their pin is moved up to about a mile and a half, and every distance says "about".

## Credits that must stay visible

GeoNames (CC BY 4.0), OpenStreetMap contributors (ODbL), OpenFreeMap, Natural Earth. The map shows them.
