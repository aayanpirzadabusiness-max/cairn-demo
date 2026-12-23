// Every place and every sample vehicle, as [longitude, latitude], for tools/roads-fetch.py
import { loadCairn } from '../tests/load-data.mjs';
const D = loadCairn().CAIRN.data, places = { BASE: [D.base.lon, D.base.lat] }, vehicles = {}; D.districts.forEach((d) => { places[d.key] = [d.lon, d.lat]; }); D.assets.forEach((a) => { vehicles[a.id] = [a.lon, a.lat]; });
console.log(JSON.stringify({ places, vehicles }));
