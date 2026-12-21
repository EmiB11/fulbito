import { crearApp } from './app';
import { leerPuerto } from './config';

const puerto = leerPuerto();
const app = crearApp();

app.listen(puerto, () => {
  console.log(`Fulbito API escuchando en http://localhost:${puerto}/api`);
});
