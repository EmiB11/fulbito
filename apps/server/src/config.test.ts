import { afterEach, describe, expect, it } from 'vitest';

import { leerLatenciaMs, leerPuerto, leerSimularFallo } from './config';

const respaldo = new Map<string, string | undefined>();

type VariableEntorno = 'PORT' | 'LATENCIA_MS' | 'SIMULAR_FALLO';

function fijarVariable(variable: VariableEntorno, valor: string | undefined): void {
  if (!respaldo.has(variable)) {
    respaldo.set(variable, process.env[variable]);
  }
  if (valor === undefined) {
    delete process.env[variable];
  } else {
    process.env[variable] = valor;
  }
}

afterEach(() => {
  for (const [variable, valor] of respaldo) {
    if (valor === undefined) {
      delete process.env[variable];
    } else {
      process.env[variable] = valor;
    }
  }
  respaldo.clear();
});

describe('variables de entorno', () => {
  it('lee el puerto y usa 3001 si el valor no es válido', () => {
    fijarVariable('PORT', '8080');
    expect(leerPuerto()).toBe(8080);
    fijarVariable('PORT', 'no-es-numero');
    expect(leerPuerto()).toBe(3001);
    fijarVariable('PORT', undefined);
    expect(leerPuerto()).toBe(3001);
  });

  it('lee la latencia artificial y usa 0 si el valor no es válido', () => {
    fijarVariable('LATENCIA_MS', '250');
    expect(leerLatenciaMs()).toBe(250);
    fijarVariable('LATENCIA_MS', 'abc');
    expect(leerLatenciaMs()).toBe(0);
    fijarVariable('LATENCIA_MS', '-5');
    expect(leerLatenciaMs()).toBe(0);
  });

  it('detecta SIMULAR_FALLO solo cuando es exactamente "true"', () => {
    fijarVariable('SIMULAR_FALLO', 'true');
    expect(leerSimularFallo()).toBe(true);
    fijarVariable('SIMULAR_FALLO', 'TRUE');
    expect(leerSimularFallo()).toBe(false);
    fijarVariable('SIMULAR_FALLO', undefined);
    expect(leerSimularFallo()).toBe(false);
  });
});
