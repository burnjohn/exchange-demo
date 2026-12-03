// `GET /reference/countries` for the stories: the names of every country code the traffic fixtures use. It is not a
// fixture file: the contract test for `reference/*` fixtures wants integer codes, and country codes are ISO-3 strings.
export const COUNTRIES = Object.freeze([
    { code: 'AUS', name: 'Australia' },
    { code: 'CAN', name: 'Canada' },
    { code: 'DEU', name: 'Germany' },
    { code: 'FRA', name: 'France' },
    { code: 'GBR', name: 'United Kingdom' },
    { code: 'IRL', name: 'Ireland' },
    { code: 'NLD', name: 'Netherlands' },
    { code: 'SGP', name: 'Singapore' },
    { code: 'UKR', name: 'Ukraine' },
    { code: 'USA', name: 'United States' },
]);
