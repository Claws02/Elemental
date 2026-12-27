// BAKER — makes the instruments (Instruments.js) on a thread of its own, so the game never waits for one. { id, name, hz, rate } → { id, data }
import { bake } from './Instruments.js';
onmessage = e => { const { id, name, hz, rate } = e.data, data = bake(name, hz, rate); postMessage({ id, data }, [data.buffer]); };
