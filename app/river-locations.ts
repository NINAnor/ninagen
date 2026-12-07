export type RiverCoordinate = {
  longitude: number;
  latitude: number;
};

// Approximate representative river points from OpenStreetMap; these are not sample GPS coordinates.
export const riverCoordinates: Record<string, RiverCoordinate> = {
  Altaelva: { longitude: 23.4005135, latitude: 69.8442852 },
  Drammenselva: { longitude: 9.9831316, latitude: 59.7586853 },
  Etneelva: { longitude: 5.9460713, latitude: 59.6660897 },
  Gaula: { longitude: 10.8053575, latitude: 62.9578225 },
  "Lærdalselva": { longitude: 7.4718, latitude: 61.1032 },
  Namsen: { longitude: 12.5568386, latitude: 64.6090147 },
  "Numedalslågen": { longitude: 9.4403894, latitude: 59.8524045 },
  Orkla: { longitude: 9.9863168, latitude: 62.7875733 },
  Otra: { longitude: 7.9384827, latitude: 58.1959326 },
  Surna: { longitude: 8.9807826, latitude: 62.9996703 },
  Tana: { longitude: 28.3899406, latitude: 70.4942504 },
  Vosso: { longitude: 6.2419263, latitude: 60.6328678 },
};
